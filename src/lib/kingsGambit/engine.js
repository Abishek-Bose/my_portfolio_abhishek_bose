// King's Gambit: the rules. No React, no DOM, no canvas, so it runs in plain Node
// and the tests can play whole games in a blink.
//
//   const state = createGame({ level: 1, seed: 7 });
//   const events = step(state, { up, down, left, right, fire, special }, dt);
//
// step() mutates the state and returns what happened this call as events, which
// the drawing and sound layers turn into effects. The engine knows nothing about
// how any of it looks.
//
// Update order inside one fixed step (STEP = 1/120 s):
//   1. the player: move, fire, specials and the gambit
//   2. the phase: spawn from the level script, start the boss, finish the level
//   3. the pieces: each one's own movement and attack
//   4. shots, enemy shots and pickups move
//   5. collisions: shots on pieces, shots and pieces on the player, pickups
//   6. entities that died or left the field are compacted away
// Everything random comes from the seeded generator in the state.

import {
  W, H, SQ, STEP, MAX_FRAME, PLAYER, PIECES, BOSS_SIZE, BOSS_SCORES, NO_HIT_BONUS,
  SPECIALS, START_SPECIAL, MAX_SPECIALS, GAMBIT_HOLD, laneY,
} from "./config.js";
import { LEVELS, BOSSES } from "./levels.js";

const TAU = Math.PI * 2;
const INTRO_SECONDS = 1.5;
const CLEAR_SECONDS = 2.5;
const WAVE_GRACE = 9; // after the last entry, how long we wait for stragglers
const FIRE_STEPS = Math.round(PLAYER.fireEvery / STEP);
const BOSS_HALF = BOSS_SIZE * 0.375; // hit box is smaller than the drawing
const PLAYER_SHOT_SPEED = 380;
const FORK_SPEED = 300;
const FORK_SPLIT_EVERY = 75;
const FORK_MAX_GEN = 2;
const MAX_SHOTS = 80;
const BEAM_SECONDS = 0.3;
const TOUCH_DAMAGE = 3;
const GAMBIT_DAMAGE = 6;
const GAMBIT_BOSS_DAMAGE = 10;
const PROMOTE_DELAY = 4;
const PICKUP_SPEED = 45;
const CROWN_SCORE = 500;

// ---------------------------------------------------------------- small helpers

function rand(s) {
  // mulberry32: tiny, fast and good enough for a game.
  s._r = (s._r + 0x6d2b79f5) >>> 0;
  let t = s._r;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const laneOf = (y) => clamp(Math.floor(y / SQ), 0, 7);

function nextId(s) {
  return s._id++;
}

// Lights a lane as a warning. The objects come from a fixed pool so a busy
// level does not allocate every step.
function warnLane(s, lane, w) {
  if (lane < 0 || lane > 7 || w <= 0) return;
  if (w > 1) w = 1;
  const list = s.lanes;
  for (let i = 0; i < list.length; i++) {
    if (list[i].lane === lane) {
      if (w > list[i].warn) list[i].warn = w;
      return;
    }
  }
  const o = s._lanePool[list.length];
  o.lane = lane;
  o.warn = w;
  list.push(o);
}

// Removes entities flagged _dead in place, without making a new array.
function compact(list) {
  let w = 0;
  for (let i = 0; i < list.length; i++) {
    if (!list[i]._dead) list[w++] = list[i];
  }
  list.length = w;
}

// Moves p towards (tx, ty) at the given speed; true once it has arrived.
function moveToward(p, tx, ty, speed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const stepLen = speed * STEP;
  if (d <= stepLen) {
    p.x = tx;
    p.y = ty;
    return true;
  }
  p.x += (dx / d) * stepLen;
  p.y += (dy / d) * stepLen;
  return false;
}

function halfOf(p) {
  return p.boss ? BOSS_HALF : (PIECES[p.type] ? PIECES[p.type].size : 24) * 0.38;
}

function touchesPlayer(p, pl) {
  const h = halfOf(p);
  return Math.abs(p.x - pl.x) < h + PLAYER.hitW / 2 && Math.abs(p.y - pl.y) < h + PLAYER.hitH / 2;
}

// ---------------------------------------------------------------- creating things

function makePiece(s, type, x, y) {
  const def = PIECES[type];
  const hp = def ? def.hp : 1;
  return {
    id: nextId(s), type, x, y, hp, maxHp: hp,
    flash: 0, warn: 0, air: 0, carrier: false, promoted: false, boss: false,
    guard: false, // one of the king's circling pawns
    landX: x, landY: y, // knights: the square the next jump, or this one, ends on
    dir: 0, // bishops: heading, and so the next shot: -1 up, 1 down
    // private, per piece
    _dead: false, _age: 0, _mode: 0, _t: 0, _t2: 0, _t3: 0, _n: 0,
    _vx: 0, _vy: 0, _tx: 0, _ty: 0, _fx: 0, _fy: 0,
    _drop: null, _leave: false, _touchCd: 0, _kp: false, _slot: 0,
  };
}

function addPiece(s, p) {
  s.pieces.push(p);
  return p;
}

function enemyShot(s, ev, x, y, angle, speed, kind) {
  const heavy = kind === "heavy";
  s.enemyShots.push({
    id: nextId(s), x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    kind, r: heavy ? 6 : 3.5, _dead: false,
  });
  ev.push({ type: "enemyShoot", x, y, kind });
}

function addPickup(s, kind, x, y) {
  s.pickups.push({ id: nextId(s), x: Math.min(x, W - 12), y: clamp(y, 14, H - 14), kind, age: 0, _dead: false });
}

function addShot(s, x, y, vx, vy, kind, damage, gen) {
  s.shots.push({ id: nextId(s), x, y, vx, vy, kind, damage, _gen: gen, _d: 0, _dead: false });
}

// ---------------------------------------------------------------- the state

export function createGame({ level = 1, seed } = {}) {
  const lv = clamp(Math.floor(level) || 1, 1, LEVELS.length);
  const sd = seed === undefined ? (Date.now() ^ 0x9e3779b9) >>> 0 : seed >>> 0;
  const lanePool = [];
  for (let i = 0; i < 8; i++) lanePool.push({ lane: 0, warn: 0 });
  const s = {
    phase: "intro", level: lv, levelName: LEVELS[lv - 1].name,
    time: 0, phaseTime: 0, score: 0, lives: PLAYER.lives, acc: 0, seed: sd,
    noHit: true,
    // on a lane, not between two, so holding fire hits the very first pawn
    player: { x: 60, y: laneY(3), safe: 0, castle: 0, charge: 0, dead: false },
    special: { kind: START_SPECIAL.kind, count: START_SPECIAL.count },
    shots: [], enemyShots: [], beam: null, pieces: [], pickups: [], lanes: [], boss: null,
    // private
    _r: sd, _id: 1, _lanePool: lanePool, _pending: [],
    _wi: 0, _emptyT: 0, _fireCd: 0, _spHeld: false, _spLatch: false,
    _promoteT: 0, _promoteLane: 0, _bd: null, _king: null, _ka: 0, _checks: 0,
    _bossN: 0, _bossX: 0, _bossY: 0, _beamObj: { y: 0, left: 0 }, _bossObj: null,
  };
  beginLevel(s, lv, s._pending);
  return s;
}

function beginLevel(s, level, ev) {
  s.level = level;
  s.levelName = LEVELS[level - 1].name;
  s.phase = "intro";
  s.phaseTime = 0;
  s.noHit = true;
  s.shots.length = 0;
  s.enemyShots.length = 0;
  s.pieces.length = 0;
  s.pickups.length = 0;
  s.beam = null;
  s.boss = null;
  s._wi = 0;
  s._emptyT = 0;
  s._promoteT = 0;
  s._bd = null;
  s._king = null;
  s._checks = 0;
  s.player.safe = Math.max(s.player.safe, 0.5);
  ev.push({ type: "levelStart", level, name: s.levelName });
}

// ---------------------------------------------------------------- the entry point

export function step(s, input, dt) {
  const events = [];
  if (s._pending.length) {
    for (let i = 0; i < s._pending.length; i++) events.push(s._pending[i]);
    s._pending.length = 0;
  }
  if (s.phase === "over" || s.phase === "won" || !(dt > 0)) return events;
  s.acc += Math.min(dt, MAX_FRAME);
  // The small epsilon keeps float error from losing a step at an exact boundary.
  const n = Math.floor(s.acc / STEP + 1e-6);
  s.acc = Math.max(0, s.acc - n * STEP);
  for (let i = 0; i < n; i++) {
    tick(s, input, events);
    if (s.phase === "over" || s.phase === "won") break;
  }
  return events;
}

function tick(s, inp, ev) {
  s.time += STEP;
  s.phaseTime += STEP;
  s.lanes.length = 0;
  if (s.beam) {
    s.beam.left -= STEP;
    if (s.beam.left <= 0) s.beam = null;
  }
  tickPlayer(s, inp, ev);
  tickPhase(s, ev);
  tickPromotion(s, ev);
  tickPieces(s, ev);
  tickShots(s, ev);
  collide(s, ev);
  compact(s.shots);
  compact(s.enemyShots);
  compact(s.pieces);
  compact(s.pickups);
  endOfBoss(s, ev);
}

// ---------------------------------------------------------------- the player

function tickPlayer(s, inp, ev) {
  const pl = s.player;
  if (pl.dead) return;
  let dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  let dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
  if (dx && dy) {
    dx *= Math.SQRT1_2;
    dy *= Math.SQRT1_2;
  }
  pl.x = clamp(pl.x + dx * PLAYER.speed * STEP, PLAYER.w / 2, PLAYER.maxX);
  pl.y = clamp(pl.y + dy * PLAYER.speed * STEP, PLAYER.h / 2, H - PLAYER.h / 2);
  if (pl.safe > 0) pl.safe = Math.max(0, pl.safe - STEP);
  if (pl.castle > 0) pl.castle = Math.max(0, pl.castle - STEP);

  if (s._fireCd > 0) s._fireCd--;
  if (inp.fire && s._fireCd <= 0 && s.shots.length < MAX_SHOTS) {
    addShot(s, pl.x + 16, pl.y, PLAYER_SHOT_SPEED, 0, "shot", 1, 0);
    ev.push({ type: "shoot", x: pl.x + 16, y: pl.y });
    s._fireCd = FIRE_STEPS;
  }
  tickSpecial(s, inp, ev);
}

// A special fires on the press. With none left, holding builds the gambit ring.
// _spLatch stops one press from doing both: the press that spends the last
// special, or completes a gambit, must be let go before it counts again.
function tickSpecial(s, inp, ev) {
  const pl = s.player;
  const want = !!inp.special;
  const rising = want && !s._spHeld;
  s._spHeld = want;
  if (!want) {
    s._spLatch = false;
    pl.charge = 0;
    return;
  }
  if (s.phase !== "wave" && s.phase !== "boss") {
    pl.charge = 0;
    return;
  }
  const sp = s.special;
  if (sp.kind && sp.count > 0) {
    pl.charge = 0;
    if (rising) fireSpecial(s, ev);
    s._spLatch = true;
    return;
  }
  if (s._spLatch || s.lives <= 1) {
    pl.charge = 0;
    return;
  }
  pl.charge += STEP / GAMBIT_HOLD;
  if (pl.charge >= 1) {
    pl.charge = 0;
    s._spLatch = true;
    gambit(s, ev);
  }
}

function fireSpecial(s, ev) {
  const pl = s.player;
  const sp = s.special;
  const kind = sp.kind;
  sp.count--;
  if (sp.count <= 0) {
    sp.count = 0;
    sp.kind = null;
  }
  ev.push({ type: "special", kind, x: pl.x, y: pl.y });
  if (kind === "fork") {
    if (s.shots.length < MAX_SHOTS - 3) {
      const ang = [-0.35, 0, 0.35];
      for (let i = 0; i < 3; i++) {
        addShot(s, pl.x + 16, pl.y, Math.cos(ang[i]) * FORK_SPEED, Math.sin(ang[i]) * FORK_SPEED, "fork", 2, 0);
      }
    }
  } else if (kind === "skewer") {
    skewer(s, ev);
  } else if (kind === "castle") {
    pl.castle = SPECIALS.castle.seconds;
  }
}

// One beam along the player's lane: damage everything in it, clear shots in it.
function skewer(s, ev) {
  const pl = s.player;
  const b = s._beamObj;
  b.y = pl.y;
  b.left = BEAM_SECONDS;
  s.beam = b;
  for (let i = 0; i < s.pieces.length; i++) {
    const p = s.pieces[i];
    if (p._dead || p.x + halfOf(p) < pl.x) continue;
    if (Math.abs(p.y - pl.y) < halfOf(p) + 8) damagePiece(s, p, 6, ev, false);
  }
  for (let i = 0; i < s.enemyShots.length; i++) {
    const e = s.enemyShots[i];
    if (e.x > pl.x - 4 && Math.abs(e.y - pl.y) < e.r + 8) e._dead = true;
  }
}

// Gives up a life to win the board: no enemy shots, every piece hurt, specials back.
function gambit(s, ev) {
  const pl = s.player;
  s.lives--;
  s.noHit = false;
  pl.safe = PLAYER.safe;
  s.special.kind = START_SPECIAL.kind;
  s.special.count = START_SPECIAL.count;
  s.enemyShots.length = 0;
  ev.push({ type: "gambit", x: pl.x, y: pl.y });
  for (let i = 0; i < s.pieces.length; i++) {
    const p = s.pieces[i];
    if (!p._dead) damagePiece(s, p, p.boss ? GAMBIT_BOSS_DAMAGE : GAMBIT_DAMAGE, ev, true);
  }
}

function hitPlayer(s, ev) {
  const pl = s.player;
  s.lives--;
  s.noHit = false;
  pl.charge = 0;
  ev.push({ type: "playerHit", x: pl.x, y: pl.y });
  if (s.lives <= 0) {
    s.lives = 0;
    pl.dead = true;
    s.phase = "over";
    ev.push({ type: "over", x: pl.x, y: pl.y });
  } else {
    pl.safe = PLAYER.safe;
  }
}

// ---------------------------------------------------------------- phases

function tickPhase(s, ev) {
  const lv = LEVELS[s.level - 1];
  if (s.phase === "intro") {
    if (s.phaseTime >= INTRO_SECONDS) {
      s.phase = "wave";
      s.phaseTime = 0;
    }
  } else if (s.phase === "wave") {
    const entries = lv.entries;
    while (s._wi < entries.length && entries[s._wi].at <= s.phaseTime) {
      spawnEntry(s, lv, entries[s._wi++]);
    }
    // Pacing guard: if the field has been empty for a moment, pull the script
    // forward so a strong player never sits through a dead stretch.
    const empty = s.pieces.length === 0 && s._promoteT <= 0;
    s._emptyT = empty ? s._emptyT + STEP : 0;
    if (s._wi < entries.length) {
      if (s._emptyT >= 0.7) {
        const gap = entries[s._wi].at - s.phaseTime;
        if (gap > 0.15) s.phaseTime += gap - 0.15;
        s._emptyT = 0;
      }
    } else if (s._emptyT >= 0.4 || s.phaseTime > lv.length + WAVE_GRACE) {
      startBoss(s, ev);
    }
  } else if (s.phase === "clear") {
    if (s.phaseTime >= CLEAR_SECONDS) {
      if (s.level >= LEVELS.length) {
        s.phase = "won";
        s.phaseTime = 0;
        ev.push({ type: "won", score: s.score });
      } else {
        beginLevel(s, s.level + 1, ev);
      }
    }
  }
}

function spawnEntry(s, lv, e) {
  if (e.piece === "crown") {
    addPickup(s, "crown", W + 12, laneY(e.lane));
    return;
  }
  const p = makePiece(s, e.piece, W + 18 + (e.dx || 0), laneY(e.lane));
  if (e.drop) {
    p.carrier = true;
    p._drop = e.drop;
  }
  const t = lv.tune;
  if (e.piece === "bishop") {
    p._vx = -55;
    p._vy = 55 * (e.dir || 1);
    p._t = 1.3 + rand(s) * 0.8;
  } else if (e.piece === "knight") {
    p._t = t.knightWait;
    knightPlan(s, p);
  } else if (e.piece === "rook") {
    p._tx = W - 70 - rand(s) * 80;
  } else if (e.piece === "queen") {
    p._tx = W - 80 - rand(s) * 70;
  }
  addPiece(s, p);
}

function startBoss(s, ev) {
  const bd = BOSSES[s.level - 1];
  s._bd = bd;
  s.phase = "boss";
  s.phaseTime = 0;
  s._promoteT = 0;
  s._checks = 0;
  for (let i = 0; i < s.pieces.length; i++) s.pieces[i]._leave = true;
  const mk = (type, x, y, hp) => {
    const p = makePiece(s, type, x, y);
    p.boss = true;
    p.hp = hp;
    p.maxHp = hp;
    return addPiece(s, p);
  };
  if (bd.id === "bishops") {
    const half = bd.hp / 2;
    const a = mk("bishop", W + 60, 100, half);
    const b = mk("bishop", W + 140, 220, half);
    a._vx = -bd.speed; a._vy = bd.speed;
    b._vx = -bd.speed; b._vy = -bd.speed;
    a._t = 1.8; b._t = 2.6;
    a._tx = 440; b._tx = 380; // where each one comes to rest on entering
  } else {
    const type = { tower: "rook", knight: "knight", queen: "queen", king: "king" }[bd.id];
    const p = mk(type, W + 70, H / 2, bd.hp);
    p._tx = bd.homeX || 400;
    p._ty = H / 2;
    if (bd.id === "king") s._king = p;
  }
  s.boss = { name: bd.name, hp: bd.hp, maxHp: bd.hp, check: false };
  ev.push({ type: "bossStart", name: bd.name });
}

// When the last boss piece is gone: score it, sweep the board, start the clear.
function endOfBoss(s, ev) {
  if (s.phase !== "boss" || !s.boss) return;
  let hp = 0;
  let alive = 0;
  for (let i = 0; i < s.pieces.length; i++) {
    const p = s.pieces[i];
    if (p.boss && !p._dead) {
      alive++;
      hp += p.hp;
    }
  }
  s._bossN = alive;
  s.boss.hp = hp;
  if (alive > 0) return;
  const bd = s._bd;
  const bonus = BOSS_SCORES[s.level - 1];
  s.score += bonus;
  ev.push({ type: "bossDown", name: bd.name, score: bonus, x: s._bossX, y: s._bossY });
  for (let i = 0; i < s.pieces.length; i++) {
    const p = s.pieces[i];
    ev.push({ type: "kill", x: p.x, y: p.y, piece: { type: p.type, boss: p.boss }, score: 0 });
  }
  s.pieces.length = 0;
  s.enemyShots.length = 0;
  s.boss = null;
  s._king = null;
  s.phase = "clear";
  s.phaseTime = 0;
  if (s.noHit) s.score += NO_HIT_BONUS;
  ev.push({ type: "levelClear", level: s.level, noHit: s.noHit });
}

// A pawn that gets past the left edge becomes a queen four seconds later, at
// most one at a time. The lane lights up for the last second as a warning.
function tickPromotion(s, ev) {
  if (s._promoteT <= 0) return;
  if (s.phase !== "wave") {
    s._promoteT = 0;
    return;
  }
  // With nothing else on the board the wait runs three times as fast, so a
  // quiet moment never drags on for the full four seconds.
  s._promoteT -= s.pieces.length === 0 ? STEP * 3 : STEP;
  warnLane(s, s._promoteLane, 1 - s._promoteT / 1.0);
  if (s._promoteT <= 0) {
    const q = makePiece(s, "queen", W + 30, laneY(s._promoteLane));
    q.promoted = true;
    q._tx = W - 70 - rand(s) * 60;
    addPiece(s, q);
  }
}

function promoteBlocked(s) {
  if (s._promoteT > 0) return true;
  for (let i = 0; i < s.pieces.length; i++) if (s.pieces[i].promoted && !s.pieces[i]._dead) return true;
  return false;
}

// ---------------------------------------------------------------- pieces

function tickPieces(s, ev) {
  const lv = LEVELS[s.level - 1];
  const n = s.pieces.length; // pieces added during the loop start next step
  for (let i = 0; i < n; i++) {
    const p = s.pieces[i];
    if (p._dead) continue;
    p._age += STEP;
    if (p.flash > 0) p.flash = Math.max(0, p.flash - STEP);
    if (p._touchCd > 0) p._touchCd -= STEP;
    if (p.boss) {
      tickBoss(s, p, ev);
      continue;
    }
    if (p._kp) {
      tickKingPawn(s, p);
      continue;
    }
    if (p._leave || (p._age > 26 && p.type !== "pawn")) {
      p._leave = true;
      leave(p);
      continue;
    }
    switch (p.type) {
      case "pawn": tickPawn(s, p, lv, ev); break;
      case "knight": tickKnight(s, p, lv, ev); break;
      case "bishop": tickBishop(s, p, lv, ev); break;
      case "rook": tickRook(s, p, lv, ev); break;
      case "queen": tickQueen(s, p, lv, ev); break;
      default: break;
    }
  }
}

// Pieces told to go slide off the right edge; they stop attacking meanwhile.
function leave(p) {
  p.warn = 0;
  p.air = 0;
  p.x += 170 * STEP;
  if (p.x > W + 70) p._dead = true;
}

function tickPawn(s, p, lv, ev) {
  p.x -= lv.tune.pawnSpeed * STEP;
  if (p.x < -20) {
    p._dead = true;
    if (s.level >= 2 && s.phase === "wave" && !promoteBlocked(s)) {
      s._promoteT = PROMOTE_DELAY;
      s._promoteLane = laneOf(p.y);
      ev.push({ type: "promote", x: 0, y: p.y });
    }
  }
}

// -- knight: waits, then jumps two squares left and one up or down.

function knightPlan(s, p) {
  const pl = s.player;
  let dy = rand(s) < 0.5 ? -SQ : SQ;
  if (rand(s) < 0.4) dy = pl.y < p.y ? -SQ : SQ; // sometimes hunts your lane
  if (p.y + dy < 20 || p.y + dy > H - 20) dy = -dy;
  // Never land right on top of the player: the warning is for dodging a shot
  // of yours, not for being cornered by a square you could not reach.
  if (Math.abs(p.x - 2 * SQ - pl.x) < 50 && Math.abs(p.y + dy - pl.y) < 34 && p.y - dy > 20 && p.y - dy < H - 20) dy = -dy;
  p.landX = p.x - 2 * SQ;
  p.landY = p.y + dy;
}

function tickKnight(s, p, lv, ev) {
  const wait = lv.tune.knightWait;
  if (p._mode === 0) {
    p._t -= STEP;
    p.warn = clamp(1 - p._t / wait, 0, 1);
    if (p._t <= 0) {
      p._mode = 1;
      p._t = 0.5;
      p._fx = p.x;
      p._fy = p.y;
    }
  } else {
    p._t -= STEP;
    const u = clamp(1 - p._t / 0.5, 0, 1);
    p.x = p._fx + (p.landX - p._fx) * u;
    p.y = p._fy + (p.landY - p._fy) * u;
    p.air = Math.sin(Math.PI * u);
    if (p._t <= 0) {
      p.x = p.landX;
      p.y = p.landY;
      p.air = 0;
      p.warn = 0;
      p._mode = 0;
      p._t = wait;
      ev.push({ type: "knightLand", x: p.x, y: p.y });
      knightPlan(s, p);
    }
  }
  if (p.x < -30) p._dead = true;
}

// -- bishop: slides diagonally, bounces, fires along its own diagonal.

function tickBishop(s, p, lv, ev) {
  p.x += p._vx * STEP;
  p.y += p._vy * STEP;
  const lo = 18;
  const hi = H - 18;
  if (p.y < lo) { p.y = lo; p._vy = Math.abs(p._vy); }
  if (p.y > hi) { p.y = hi; p._vy = -Math.abs(p._vy); }
  p.dir = p._vy < 0 ? -1 : 1;
  p._t -= STEP;
  p.warn = p._t < 0.5 ? clamp(1 - p._t / 0.5, 0, 1) : 0;
  if (p._t <= 0) {
    const ang = Math.atan2(p._vy, p._vx);
    enemyShot(s, ev, p.x, p.y, ang, 130 * lv.tune.shotSpeed, "small");
    p._t = lv.tune.bishopEvery;
    p.warn = 0;
  }
  if (p.x < -30) p._dead = true;
}

// -- rook: slides in, lines up with you along its file, glows, fires one heavy shot.

function tickRook(s, p, lv, ev) {
  const pl = s.player;
  if (p._mode === 0) {
    p.x -= 150 * STEP;
    if (p.x <= p._tx) p._mode = 1;
  } else if (p._mode === 1) {
    const ty = laneY(laneOf(pl.y));
    if (moveToward(p, p.x, ty, 120)) {
      p._mode = 2;
      p._t = 0.65;
    }
  } else if (p._mode === 2) {
    p._t -= STEP;
    p.warn = clamp(1 - p._t / 0.65, 0, 1);
    warnLane(s, laneOf(p.y), p.warn);
    if (p._t <= 0) {
      enemyShot(s, ev, p.x - 18, p.y, Math.PI, 175, "heavy");
      p.warn = 0;
      p._n++;
      p._mode = 3;
      p._t = 0.45;
    }
  } else {
    p._t -= STEP;
    if (p._t <= 0) {
      if (p._n >= lv.tune.rookShots) p._leave = true;
      else p._mode = 1;
    }
  }
}

// -- queen: moves like a rook, then like a bishop, and fires aimed shots.

function queenPickTarget(s, p, rookTurn) {
  const lo = W * 0.42;
  for (let tries = 0; tries < 8; tries++) {
    const d = SQ * (1 + Math.floor(rand(s) * 3));
    let tx = p.x;
    let ty = p.y;
    if (rookTurn) {
      if (rand(s) < 0.5) tx += (rand(s) < 0.5 ? -d : d);
      else ty += (rand(s) < 0.5 ? -d : d);
    } else {
      tx += rand(s) < 0.5 ? -d : d;
      ty += rand(s) < 0.5 ? -d : d;
    }
    if (tx >= lo && tx <= W - 24 && ty >= 24 && ty <= H - 24) {
      p._tx = tx;
      p._ty = ty;
      return;
    }
  }
  p._tx = p.x;
  p._ty = p.y;
}

function aimedFan(s, ev, p, speed, flanks, spread) {
  const pl = s.player;
  const a = Math.atan2(pl.y - p.y, pl.x - p.x);
  enemyShot(s, ev, p.x, p.y, a, speed, "small");
  for (let k = 1; k <= flanks; k++) {
    enemyShot(s, ev, p.x, p.y, a - k * spread, speed, "small");
    enemyShot(s, ev, p.x, p.y, a + k * spread, speed, "small");
  }
}

function tickQueen(s, p, lv, ev) {
  const spd = 125 * lv.tune.shotSpeed;
  if (p._mode === 0) {
    p.x -= 150 * STEP;
    if (p.x <= p._tx) { p._mode = 1; p._t = 0.5; }
  } else if (p._mode === 1) {
    p._t -= STEP;
    if (p._t <= 0) {
      queenPickTarget(s, p, p._n % 2 === 0);
      p._mode = 2;
    }
  } else if (p._mode === 2) {
    if (moveToward(p, p._tx, p._ty, 130)) { p._mode = 3; p._t = 0.6; }
  } else {
    p._t -= STEP;
    p.warn = clamp(1 - p._t / 0.6, 0, 1);
    if (p._t <= 0) {
      aimedFan(s, ev, p, spd, lv.tune.queenFan, 0.38);
      p.warn = 0;
      p._n++;
      p._mode = 1;
      p._t = 0.5;
      if (p._n >= 5) p._leave = true;
    }
  }
}

// ---------------------------------------------------------------- bosses

function tickBoss(s, p, ev) {
  const bd = s._bd;
  p.warn = 0;
  // Every boss starts by sliding in from the right.
  if (p._mode === 0 && bd.id !== "bishops") {
    p.x -= 85 * STEP;
    if (p.x <= p._tx) { p.x = p._tx; p._mode = 1; p._t = 0.8; p._n = 0; if (bd.id === "king") { p._t2 = bd.diveEvery; spawnKingRing(s, bd.pawns); } }
    return;
  }
  const hard = s.boss && s.boss.hp / s.boss.maxHp < bd.phase2;
  switch (bd.id) {
    case "tower": tickTower(s, p, bd, hard, ev); break;
    case "bishops": tickBossBishop(s, p, bd, ev); break;
    case "knight": tickBlackKnight(s, p, bd, hard, ev); break;
    case "queen": tickBossQueen(s, p, bd, hard, ev); break;
    case "king": tickKing(s, p, bd, hard, ev); break;
    default: break;
  }
}

// The Tower. Modes: 1 pick a lane and light it, 2 slide, 3 glow, 4 rest.
function tickTower(s, p, bd, hard, ev) {
  if (p._mode === 1) {
    if (p._t2 === 0) {
      // Every other move it comes for the player's lane, so standing still and
      // firing does not win. The lit lane gives about two seconds to leave it.
      let lane = 1 + Math.floor(rand(s) * 6);
      if (p._n++ % 2) lane = clamp(laneOf(s.player.y), 1, 6);
      if (lane === laneOf(p.y)) lane = lane === 6 ? 1 : lane + 1;
      p._ty = laneY(lane);
      p._t = bd.lightUp;
      p._t2 = 1; // a lane has been chosen
    }
    p._t -= STEP;
    warnLane(s, laneOf(p._ty), 1 - p._t / bd.lightUp);
    p.warn = 0;
    if (p._t <= 0) { p._mode = 2; p._t2 = 0; }
  } else if (p._mode === 2) {
    if (moveToward(p, p.x, p._ty, bd.slide)) { p._mode = 3; p._t = bd.charge; }
  } else if (p._mode === 3) {
    p._t -= STEP;
    p.warn = clamp(1 - p._t / bd.charge, 0, 1);
    warnLane(s, laneOf(p.y), p.warn);
    // late in the fight it fires along two more lanes, where the board has them
    const above = hard && p.y - 2 * SQ > 0;
    const below = hard && p.y + 2 * SQ < H;
    if (above) warnLane(s, laneOf(p.y - 2 * SQ), p.warn);
    if (below) warnLane(s, laneOf(p.y + 2 * SQ), p.warn);
    if (p._t <= 0) {
      enemyShot(s, ev, p.x - 56, p.y, Math.PI, bd.shotSpeed, "heavy");
      if (above) enemyShot(s, ev, p.x - 56, p.y - 2 * SQ, Math.PI, bd.shotSpeed, "heavy");
      if (below) enemyShot(s, ev, p.x - 56, p.y + 2 * SQ, Math.PI, bd.shotSpeed, "heavy");
      p.warn = 0;
      p._mode = 4;
      p._t = bd.rest * (hard ? 0.8 : 1);
    }
  } else if (p._mode === 4) {
    p._t -= STEP;
    if (p._t <= 0) p._mode = 1;
  } else {
    p._mode = 1;
  }
}

// The Bishops: two of them bounce around a box on crossing diagonals.
function tickBossBishop(s, p, bd, ev) {
  const lone = s._bossN === 1;
  const k = lone ? bd.survivorSpeed : 1;
  if (p._mode === 0) {
    // enter: slide left along the diagonal until inside the box
    p.x -= bd.speed * 1.5 * STEP;
    if (p.x <= p._tx) p._mode = 1;
    return;
  }
  p.x += p._vx * k * STEP;
  p.y += p._vy * k * STEP;
  if (p.x < 290) { p.x = 290; p._vx = Math.abs(p._vx); }
  if (p.x > 460) { p.x = 460; p._vx = -Math.abs(p._vx); }
  if (p.y < 55) { p.y = 55; p._vy = Math.abs(p._vy); }
  if (p.y > 265) { p.y = 265; p._vy = -Math.abs(p._vy); }
  p._t -= STEP;
  p.warn = p._t < bd.charge ? clamp(1 - p._t / bd.charge, 0, 1) : 0;
  if (p._t <= 0) {
    const sp = bd.shotSpeed * (lone ? 1.15 : 1);
    // down and up the two diagonals that lead to the player's side
    enemyShot(s, ev, p.x, p.y, (Math.PI * 3) / 4, sp, "small");
    enemyShot(s, ev, p.x, p.y, (Math.PI * 5) / 4, sp, "small");
    if (lone) enemyShot(s, ev, p.x, p.y, Math.atan2(s.player.y - p.y, s.player.x - p.x), sp, "small");
    p._t = lone ? bd.survivorFireEvery : bd.fireEvery;
    p.warn = 0;
  }
}

// The Black Knight: L-shaped jumps, with a four-shot shockwave on each landing.
// Modes: 1 wait and show the landing, 2 in the air.
const KNIGHT_JUMPS = [
  [-120, -60], [-120, 60], [120, -60], [120, 60], [-60, -120], [-60, 120], [60, -120], [60, 120],
];
function blackKnightPlan(s, p) {
  let best = -1;
  let count = 0;
  for (let i = 0; i < KNIGHT_JUMPS.length; i++) {
    const tx = p.x + KNIGHT_JUMPS[i][0];
    const ty = p.y + KNIGHT_JUMPS[i][1];
    if (tx >= 265 && tx <= 455 && ty >= 55 && ty <= 265) {
      count++;
      if (rand(s) * count < 1) best = i; // reservoir pick, uniform among the valid
    }
  }
  if (best < 0) {
    // boxed in: take the jump that ends nearest the middle
    let bd2 = Infinity;
    for (let i = 0; i < KNIGHT_JUMPS.length; i++) {
      const dx = p.x + KNIGHT_JUMPS[i][0] - 360;
      const dy = p.y + KNIGHT_JUMPS[i][1] - 160;
      if (dx * dx + dy * dy < bd2) { bd2 = dx * dx + dy * dy; best = i; }
    }
  }
  p.landX = clamp(p.x + KNIGHT_JUMPS[best][0], 265, 455);
  p.landY = clamp(p.y + KNIGHT_JUMPS[best][1], 55, 265);
}

function tickBlackKnight(s, p, bd, hard, ev) {
  if (p._mode === 1) {
    if (p._t2 === 0) {
      blackKnightPlan(s, p);
      p._t = hard ? bd.wait2 : bd.wait;
      p._t3 = p._t;
      p._t2 = 1;
    }
    p._t -= STEP;
    p.warn = clamp(1 - p._t / p._t3, 0, 1);
    if (p._t <= 0) {
      p._mode = 2;
      p._t = bd.jump;
      p._fx = p.x;
      p._fy = p.y;
    }
  } else {
    p._t -= STEP;
    const u = clamp(1 - p._t / bd.jump, 0, 1);
    p.x = p._fx + (p.landX - p._fx) * u;
    p.y = p._fy + (p.landY - p._fy) * u;
    p.air = Math.sin(Math.PI * u);
    p.warn = 0;
    if (p._t <= 0) {
      p.x = p.landX;
      p.y = p.landY;
      p.air = 0;
      p._mode = 1;
      p._t2 = 0;
      ev.push({ type: "knightLand", x: p.x, y: p.y });
      shockwave(s, ev, p, bd, hard);
    }
  }
}

// Shots fan out around the line to the player, with a clear gap in the middle
// of that line (nudged a little, so standing still is not a sure thing).
function shockwave(s, ev, p, bd, hard) {
  const pl = s.player;
  const a = Math.atan2(pl.y - p.y, pl.x - p.x) + (rand(s) - 0.5) * 0.24;
  const offs = hard ? [-1.3, -0.85, -0.4, 0.4, 0.85, 1.3] : [-0.95, -0.4, 0.4, 0.95];
  for (let i = 0; i < offs.length; i++) enemyShot(s, ev, p.x, p.y, a + offs[i], bd.shotSpeed, "small");
}

// The Queen: dashes along a lane, slides along a diagonal, fires fans with a gap.
// Modes: 1 idle, 2 line up, 3 warn, 4 dash or slide, 5 return.
const QUEEN_CYCLE = ["lane", "fan", "diag", "fan"];
function tickBossQueen(s, p, bd, hard, ev) {
  const k = hard ? 1.25 : 1;
  const kind = QUEEN_CYCLE[p._n % QUEEN_CYCLE.length];
  switch (p._mode) {
    case 1: // idle
      p._t -= STEP;
      if (p._t <= 0) {
        if (kind === "lane") {
          p._ty = clamp(s.player.y, 62, H - 62);
          p._mode = 2;
        } else if (kind === "diag") {
          const down = p.y < H / 2;
          p._vy = down ? 1 : -1;
          const room = down ? H - 55 - p.y : p.y - 55;
          const d = Math.max(60, Math.min(190, room, p.x - 200));
          p._tx = p.x - d;
          p._ty = p.y + p._vy * d;
          p._t = bd.warn;
          p._mode = 3;
        } else {
          p._t = bd.fanWarn;
          p._mode = 3;
        }
      }
      break;
    case 2: // line up with the player's lane before a dash
      if (moveToward(p, p.x, p._ty, 200)) { p._mode = 3; p._t = bd.warn; }
      break;
    case 3: { // warn
      p._t -= STEP;
      const total = kind === "fan" ? bd.fanWarn : bd.warn;
      p.warn = clamp(1 - p._t / total, 0, 1);
      queenLanes(s, p, kind, p.warn);
      if (p._t <= 0) {
        if (kind === "fan") {
          queenFan(s, ev, p, bd);
          if (hard) { p._mode = 6; p._t = 0.85; p.warn = 0; }
          else { p._mode = 1; p._t = 0.6; p._n++; p.warn = 0; }
        } else {
          p._mode = 4;
        }
      }
      break;
    }
    case 4: // the dash or slide itself; the lanes stay lit while she is in them
      queenLanes(s, p, kind, 1);
      if (kind === "lane") {
        if (moveToward(p, 200, p.y, bd.dash * k)) p._mode = 5;
      } else if (moveToward(p, p._tx, p._ty, bd.diag * k)) {
        p._mode = 5;
      }
      break;
    case 5: // back home, slowly, so the player gets a breath
      if (moveToward(p, bd.homeX, kind === "diag" ? H / 2 : p.y, 140)) {
        p._mode = 1;
        p._t = 0.6;
        p._n++;
      }
      break;
    case 6: // second fan of the hard phase, a short warning of its own
      p._t -= STEP;
      p.warn = clamp(1 - p._t / 0.85, 0, 1);
      if (p._t <= 0) {
        queenFan(s, ev, p, bd);
        p.warn = 0;
        p._mode = 1;
        p._t = 0.6;
        p._n++;
      }
      break;
    default:
      p._mode = 1;
      p._t = 0.5;
  }
}

// Lights the lanes a dash or slide will cover. The body is wider than a lane, so
// one lane more on each side than the path itself.
function queenLanes(s, p, kind, w) {
  if (kind === "lane") {
    const l = laneOf(p.y);
    warnLane(s, l - 1, w);
    warnLane(s, l, w);
    warnLane(s, l + 1, w);
  } else if (kind === "diag") {
    const a = laneOf(Math.min(p.y, p._ty)) - 1;
    const b = laneOf(Math.max(p.y, p._ty)) + 1;
    for (let l = a; l <= b; l++) warnLane(s, l, w);
  }
}

// Seven shots fanned on the player with one angle left out: a clear gap.
function queenFan(s, ev, p, bd) {
  const pl = s.player;
  const a = Math.atan2(pl.y - p.y, pl.x - p.x);
  // Mostly the gap is right on the player, sometimes one shot to either side.
  const gap = [0, 0, 1, -1][Math.floor(rand(s) * 4)];
  for (let k = -3; k <= 3; k++) {
    if (k === gap) continue;
    enemyShot(s, ev, p.x - 20, p.y, a + k * 0.32, bd.shotSpeed, "small");
  }
}

// The King. Pawns circle him and he cannot be hurt while any remain. With none
// left he is in check for a few seconds, then a smaller ring arrives.
function spawnKingRing(s, count) {
  const king = s._king;
  for (let i = 0; i < count; i++) {
    const p = makePiece(s, "pawn", W + 24 + i * 14, 40 + rand(s) * (H - 80));
    p._kp = true;
    p.guard = true;
    p._mode = 0; // joining
    p._slot = (TAU * i) / count;
    addPiece(s, p);
  }
  if (king) king._t3 = 0;
}

function kingOrbitPos(s, p, bd) {
  const a = s._ka + p._slot;
  p._tx = s._king.x + Math.cos(a) * bd.orbitR;
  p._ty = s._king.y + Math.sin(a) * bd.orbitR;
}

function tickKingPawn(s, p) {
  const bd = s._bd;
  if (!bd || !s._king || s.phase !== "boss") {
    p._kp = false;
    p._leave = true;
    return;
  }
  if (p._mode === 3) { // diving: marches left like any pawn, but never promotes
    p.x -= 90 * STEP;
    if (p.x < -20) p._dead = true;
    return;
  }
  kingOrbitPos(s, p, bd);
  if (p._mode === 0) {
    if (moveToward(p, p._tx, p._ty, 170)) p._mode = 1;
    return;
  }
  p.x = p._tx;
  p.y = p._ty;
  if (p._mode === 2) {
    p._t -= STEP;
    p.warn = clamp(1 - p._t / 0.6, 0, 1);
    warnLane(s, laneOf(p.y), p.warn);
    if (p._t <= 0) { p._mode = 3; p.warn = 0; }
  }
}

function tickKing(s, p, bd, hard, ev) {
  const inCheck = s.boss.check;
  if (!inCheck) s._ka += bd.orbitSpeed * (hard ? 1.25 : 1) * STEP;
  else s._ka += bd.orbitSpeed * 0.3 * STEP;
  // A gentle bob, smaller and slower while in check. He glides from one to the
  // other: set directly, he would jump up to a lane and a half as check begins.
  const bob = H / 2 + Math.sin(s.time * (inCheck ? 0.6 : 0.9)) * (inCheck ? 14 : 45);
  p.y += clamp(bob - p.y, -60 * STEP, 60 * STEP);

  let pawns = 0;
  for (let i = 0; i < s.pieces.length; i++) if (s.pieces[i]._kp && !s.pieces[i]._dead) pawns++;

  if (inCheck) {
    p.warn = 1;
    p._t -= STEP;
    if (p._t <= 0) {
      s.boss.check = false;
      s._checks++;
      ev.push({ type: "checkEnd", x: p.x, y: p.y });
      spawnKingRing(s, Math.max(1, bd.pawns - s._checks));
      p._t2 = bd.diveEvery;
      p._t3 = 0;
    }
    return;
  }
  if (pawns === 0) {
    s.boss.check = true;
    p._t = bd.checkSeconds;
    p.warn = 1;
    ev.push({ type: "check", x: p.x, y: p.y });
    return;
  }
  // a pawn breaks away now and then, with a warning
  p._t2 -= STEP;
  if (p._t2 <= 0) {
    p._t2 = bd.diveEvery * (hard ? 0.8 : 1);
    let pick = null;
    let seen = 0;
    for (let i = 0; i < s.pieces.length; i++) {
      const q = s.pieces[i];
      if (q._kp && !q._dead && q._mode === 1) {
        seen++;
        if (rand(s) * seen < 1) pick = q;
      }
    }
    if (pick) { pick._mode = 2; pick._t = 0.6; }
  }
  // and he fires now and then
  p._t3 += STEP;
  const gap = bd.fireEvery * (hard ? 0.8 : 1);
  if (p._t3 > gap - 0.6) p.warn = clamp((p._t3 - (gap - 0.6)) / 0.6, 0, 1);
  if (p._t3 >= gap) {
    p._t3 = 0;
    p.warn = 0;
    const a = Math.atan2(s.player.y - p.y, s.player.x - p.x);
    enemyShot(s, ev, p.x - 50, p.y, a, bd.shotSpeed, "small");
    if (hard) {
      enemyShot(s, ev, p.x - 50, p.y, a - 0.45, bd.shotSpeed, "small");
      enemyShot(s, ev, p.x - 50, p.y, a + 0.45, bd.shotSpeed, "small");
    }
  }
}

// ---------------------------------------------------------------- shots

function tickShots(s, ev) {
  const shots = s.shots;
  const n = shots.length;
  for (let i = 0; i < n; i++) {
    const sh = shots[i];
    sh.x += sh.vx * STEP;
    sh.y += sh.vy * STEP;
    if (sh.x > W + 12 || sh.y < -12 || sh.y > H + 12 || sh.x < -12) {
      sh._dead = true;
      continue;
    }
    if (sh.kind === "fork" && sh._gen < FORK_MAX_GEN) {
      sh._d += FORK_SPEED * STEP;
      if (sh._d >= FORK_SPLIT_EVERY) forkSplit(s, sh);
    }
  }
  const es = s.enemyShots;
  for (let i = 0; i < es.length; i++) {
    const e = es[i];
    e.x += e.vx * STEP;
    e.y += e.vy * STEP;
    if (e.x < -24 || e.x > W + 24 || e.y < -24 || e.y > H + 24) e._dead = true;
  }
  const pk = s.pickups;
  for (let i = 0; i < pk.length; i++) {
    pk[i].x -= PICKUP_SPEED * STEP;
    pk[i].age += STEP;
    if (pk[i].x < -20) pk[i]._dead = true;
  }
}

// A fork shot breaks into two at an angle, so the volley spreads across the
// board: 3 shots become 6, then 12.
function forkSplit(s, sh) {
  // Not inside a piece: the shot is about to hit it, and children born inside
  // would all hit at once.
  for (let i = 0; i < s.pieces.length; i++) {
    const p = s.pieces[i];
    const h = halfOf(p) + 8;
    if (!p._dead && Math.abs(sh.x - p.x) < h && Math.abs(sh.y - p.y) < h) return;
  }
  if (s.shots.length >= MAX_SHOTS - 2) return;
  sh._dead = true;
  const ang = Math.atan2(sh.vy, sh.vx);
  for (let k = -1; k <= 1; k += 2) {
    const a = ang + k * 0.4;
    addShot(s, sh.x, sh.y, Math.cos(a) * FORK_SPEED, Math.sin(a) * FORK_SPEED, "fork", 2, sh._gen + 1);
  }
}

// ---------------------------------------------------------------- damage and collisions

// Returns true when the shot should be used up. A knight in mid-jump, or a piece
// still off the board, cannot be hit, so the shot flies on through.
function damagePiece(s, p, dmg, ev, force, fork) {
  if (p._dead) return false;
  // nothing is shot down at the edge before the player has seen it
  if (!force && (p.air > 0.05 || p.x - halfOf(p) > W - 10)) return false;
  if (p.boss && p.type === "king" && !(s.boss && s.boss.check)) {
    ev.push({ type: "hit", x: p.x, y: p.y, blocked: true });
    return true;
  }
  // A fork volley splits into many shots, and at point-blank range a big boss
  // would soak up all of them; against bosses a fork shot counts for 1.
  if (p.boss && fork) dmg = 1;
  p.hp -= dmg;
  p.flash = 0.12;
  ev.push({ type: "hit", x: p.x, y: p.y });
  if (p.hp <= 0) killPiece(s, p, ev);
  return true;
}

function killPiece(s, p, ev) {
  p._dead = true;
  p.hp = 0;
  if (p.boss) { // where the last of the boss fell, for bossDown
    s._bossX = p.x;
    s._bossY = p.y;
  }
  const score = p.boss ? 0 : PIECES[p.type].score;
  s.score += score;
  ev.push({ type: "kill", x: p.x, y: p.y, piece: { type: p.type, boss: p.boss }, score });
  if (p.carrier && p._drop) addPickup(s, p._drop, p.x, p.y);
}

// True once the boss fight is won but not yet wrapped up (endOfBoss does that at
// the end of the step).
function bossBeaten(s) {
  if (s.phase !== "boss") return false;
  for (let i = 0; i < s.pieces.length; i++) if (s.pieces[i].boss && !s.pieces[i]._dead) return false;
  return true;
}

function collide(s, ev) {
  const pl = s.player;
  // player shots on pieces
  for (let i = 0; i < s.shots.length; i++) {
    const sh = s.shots[i];
    if (sh._dead) continue;
    for (let j = 0; j < s.pieces.length; j++) {
      const p = s.pieces[j];
      if (p._dead) continue;
      const h = halfOf(p);
      if (Math.abs(sh.x - p.x) < h + 6 && Math.abs(sh.y - p.y) < h + 3) {
        if (damagePiece(s, p, sh.damage, ev, false, sh.kind === "fork")) {
          sh._dead = true;
          break;
        }
      }
    }
  }
  // When the winning shot and the one that would take the last life land in the
  // same step, the win counts.
  if (pl.dead || bossBeaten(s)) return;
  // enemy shots on the player
  if (pl.safe <= 0) {
    for (let i = 0; i < s.enemyShots.length; i++) {
      const e = s.enemyShots[i];
      if (e._dead) continue;
      const cx = clamp(e.x, pl.x - PLAYER.hitW / 2, pl.x + PLAYER.hitW / 2);
      const cy = clamp(e.y, pl.y - PLAYER.hitH / 2, pl.y + PLAYER.hitH / 2);
      const dx = e.x - cx;
      const dy = e.y - cy;
      if (dx * dx + dy * dy < e.r * e.r) {
        e._dead = true;
        if (pl.castle > 0) {
          ev.push({ type: "castleBlock", x: e.x, y: e.y });
        } else {
          hitPlayer(s, ev);
          if (pl.dead) return;
          break;
        }
      }
    }
  }
  // pieces touching the player
  for (let i = 0; i < s.pieces.length; i++) {
    const p = s.pieces[i];
    if (p._dead || p.air > 0.05 || p._touchCd > 0 || !touchesPlayer(p, pl)) continue;
    if (pl.castle > 0) {
      p._touchCd = 0.5;
      ev.push({ type: "castleBlock", x: pl.x, y: pl.y });
      damagePiece(s, p, TOUCH_DAMAGE, ev, false);
    } else if (pl.safe <= 0) {
      p._touchCd = 0.5;
      damagePiece(s, p, TOUCH_DAMAGE, ev, false);
      if (bossBeaten(s)) return;
      hitPlayer(s, ev);
      if (pl.dead) return;
    }
  }
  // pickups
  for (let i = 0; i < s.pickups.length; i++) {
    const k = s.pickups[i];
    if (k._dead) continue;
    if (Math.abs(k.x - pl.x) < 22 && Math.abs(k.y - pl.y) < 20) {
      k._dead = true;
      takePickup(s, k, ev);
    }
  }
}

function takePickup(s, k, ev) {
  s.player.charge = 0; // a new special ends any gambit in progress
  // a crown is a life, or points when the player already has them all
  const score = k.kind === "crown" && s.lives >= PLAYER.maxLives ? CROWN_SCORE : 0;
  ev.push({ type: "pickup", kind: k.kind, x: k.x, y: k.y, score });
  if (k.kind === "crown") {
    if (score) s.score += score;
    else s.lives++;
    return;
  }
  const sp = s.special;
  const per = SPECIALS[k.kind].perPickup;
  if (sp.kind === k.kind) sp.count = Math.min(MAX_SPECIALS, sp.count + per);
  else {
    sp.kind = k.kind;
    sp.count = per;
  }
}
