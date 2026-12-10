// King's Gambit: drawing. view.draw(ctx, state, opts) paints one frame from the
// engine's state and never changes it. The view keeps only cosmetic state of its
// own (particles, floating scores, shake, a flash), fed by view.push(events).
// Draw the same state with no events and you still get a correct picture; the
// events only add the sparks.
//
// The context must already be scaled to field units (500 x 320). The sprites
// are baked at that context's scale, so they land on whole device pixels.
import { W, H, SQ, BOSS_SIZE } from "./config.js";
import { getSprites, outline, rotated, COL, KIND_COLOR } from "./sprites.js";

const TAU = Math.PI * 2;
const PMAX = 160; // particles alive at once; the oldest are reused
const RMAX = 24; // rings
const FMAX = 12; // floating scores
const BMAX = 20; // delayed bursts (a boss going down)
const GREENS = ["#c9f2d6", "#2fbf7e", "#0a8a58", "#066b46"];
const FLASH_GAP = 0.4; // seconds between two full-screen flashes: never above 2.5 a second

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------------------

export function createView() {
  // a fixed, repeatable sky
  let seed = 7;
  const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const stars = Array.from({ length: 42 }, () => {
    const layer = next() < 0.5 ? 0 : next() < 0.6 ? 1 : 2;
    return { x: next() * (W + 8), y: next() * H, layer };
  }).sort((a, b) => a.layer - b.layer); // grouped by depth: one alpha and colour change per layer

  const v = {
    t: 0,
    shake: 0,
    flash: 0,
    flashCool: 0,
    cur: 0,
    parts: Array.from({ length: PMAX }, () => ({ on: false, frag: null, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, age: 0, life: 1, g: 0, col: "#fff", sz: 2 })),
    rings: Array.from({ length: RMAX }, () => ({ on: false, x: 0, y: 0, r0: 0, r1: 0, age: 0, life: 1, col: "#fff", sq: false })),
    floats: Array.from({ length: FMAX }, () => ({ on: false, x: 0, y: 0, age: 0, text: "", col: COL.white })),
    bursts: Array.from({ length: BMAX }, () => ({ on: false, wait: 0, x: 0, y: 0, frag: "king", big: false })),
    ringCur: 0,
    floatCur: 0,
    burstCur: 0,
    // what the last frame showed, so an event that clears things (the gambit)
    // can put sparks where they were
    seenShots: new Float32Array(160),
    seenShotCount: 0,
    bossFrag: "king", // the kind of shards the last boss on screen breaks into
    lastPlayer: { x: 60, y: H / 2 },
    prevPx: 60,
    barGhost: 1,
    barName: "",
    calm: false,
    stars,
  };

  // -- spawning ------------------------------------------------------------
  const part = (frag, x, y, vx, vy, life, o = {}) => {
    const p = v.parts[(v.cur = (v.cur + 1) % PMAX)];
    p.on = true;
    p.frag = frag;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.rot = o.rot ?? 0;
    p.vr = o.vr ?? 0;
    p.age = 0;
    p.life = life;
    p.g = o.g ?? 0;
    p.col = o.col ?? "#fff";
    p.sz = o.sz ?? 2;
  };
  const count = (n) => Math.max(1, Math.round(v.calm ? n * 0.4 : n));
  const sparks = (x, y, n, cols, speed = 90, life = 0.45, sz = 2) => {
    for (let i = 0; i < count(n); i++) {
      const a = Math.random() * TAU;
      const sp = rnd(speed * 0.35, speed);
      part(null, x, y, Math.cos(a) * sp, Math.sin(a) * sp, rnd(life * 0.6, life), { col: cols[(Math.random() * cols.length) | 0], sz });
    }
  };
  const frags = (name, x, y, n, speed = 110, life = 0.8) => {
    for (let i = 0; i < count(n); i++) {
      const a = Math.random() * TAU;
      const sp = rnd(speed * 0.3, speed);
      const which = i % 3 === 2 ? "shard" : name;
      part(which, x, y, Math.cos(a) * sp, Math.sin(a) * sp - 20, rnd(life * 0.6, life), { rot: Math.random() * TAU, vr: rnd(-9, 9), g: 160 });
    }
  };
  const ring = (x, y, r0, r1, life, col, sq = false) => {
    const r = v.rings[(v.ringCur = (v.ringCur + 1) % RMAX)];
    Object.assign(r, { on: true, x, y, r0, r1, age: 0, life, col, sq });
  };
  const float = (x, y, text, col = COL.white) => {
    const f = v.floats[(v.floatCur = (v.floatCur + 1) % FMAX)];
    Object.assign(f, { on: true, x, y, age: 0, text, col });
  };
  const shake = (a) => {
    if (!v.calm) v.shake = Math.max(v.shake, a);
  };
  // Full-screen flashes are rationed so they can never strobe.
  const flash = (a) => {
    if (v.calm || v.flashCool > 0) return;
    v.flash = a;
    v.flashCool = FLASH_GAP;
  };
  const burst = (wait, x, y, frag, big) => {
    const b = v.bursts[(v.burstCur = (v.burstCur + 1) % BMAX)];
    Object.assign(b, { on: true, wait, x, y, frag, big });
  };
  const explode = (x, y, frag, big) => {
    frags(frag, x, y, big ? 9 : 5, big ? 150 : 110, big ? 1.0 : 0.8);
    sparks(x, y, big ? 12 : 6, [COL.white, COL.yg, COL.citron, "#2fbf7e"], big ? 150 : 100, 0.55, 3);
    if (big) ring(x, y, 6, 52, 0.5, COL.citron);
  };

  // -- events --------------------------------------------------------------
  v.push = (events) => {
    if (!events) return;
    for (const e of events) {
      const x = e.x ?? v.lastPlayer.x;
      const y = e.y ?? v.lastPlayer.y;
      switch (e.type) {
        case "shoot":
          sparks(x, y, 1, [COL.citron], 40, 0.15, 3);
          break;
        case "enemyShoot":
          if (!v.calm) sparks(x, y, 2, [COL.red, "#ffd9d9"], 45, 0.2, 2);
          break;
        case "hit":
          sparks(x, y, 4, [COL.white, COL.citron, COL.yg], 80, 0.3, 2);
          break;
        case "kill": {
          const pc = e.piece || {};
          const type = pc.type || "pawn";
          const boss = !!pc.boss;
          explode(x, y, type, boss);
          ring(x, y, 4, boss ? 50 : 26, 0.32, GREENS[0]);
          shake(boss ? 5 : 1.6);
          if (e.score) float(x, y - 10, String(e.score), e.score >= 1000 ? COL.citron : COL.white);
          break;
        }
        case "playerHit":
          frags("a", x, y, 14, 130, 0.9);
          sparks(x, y, 10, [COL.white, COL.spring, COL.citron], 140, 0.6, 3);
          ring(x, y, 6, 46, 0.45, COL.white);
          shake(6);
          flash(0.28);
          break;
        case "castleBlock":
          ring(x, y, 14, 34, 0.25, COL.spring);
          sparks(x, y, 4, [COL.white, COL.spring], 70, 0.3, 2);
          break;
        case "pickup": {
          const col = KIND_COLOR[e.kind] || COL.white;
          ring(x, y, 6, 36, 0.45, col);
          sparks(x, y, 8, [col, COL.white], 90, 0.5, 2);
          if (e.kind === "crown") float(x, y - 14, e.score ? String(e.score) : "+\u2665", COL.citron);
          break;
        }
        case "special":
          if (e.kind === "castle") ring(x, y, 14, 44, 0.5, COL.spring);
          else if (e.kind === "skewer") {
            shake(2);
            ring(x, y, 4, 28, 0.3, COL.white);
          } else ring(x, y, 4, 24, 0.3, COL.yg);
          break;
        case "gambit": {
          ring(x, y, 8, 560, 0.75, COL.white);
          ring(x, y, 4, 380, 0.6, COL.citron);
          frags("a", x, y, 12, 120, 0.9);
          sparks(x, y, 14, [COL.white, COL.citron], 160, 0.6, 3);
          // every shot that was on screen goes up in a spark
          const n = Math.min(v.seenShotCount, 60);
          for (let i = 0; i < n; i++) sparks(v.seenShots[i * 2], v.seenShots[i * 2 + 1], 2, [COL.red, "#ffd9d9"], 60, 0.4, 2);
          shake(5);
          flash(0.3);
          break;
        }
        case "promote":
          ring(x, y, 6, 42, 0.55, COL.spring);
          sparks(x, y, 10, [COL.spring, COL.yg, COL.white], 70, 0.7, 2);
          frags("queen", x, y - 6, 3, 60, 0.7);
          break;
        case "knightLand":
          ring(x, y, SQ * 0.3, SQ * 0.62, 0.35, GREENS[0], true);
          sparks(x, y + 8, 5, [GREENS[0], GREENS[1]], 70, 0.35, 2);
          shake(1.2);
          break;
        case "bossStart":
          shake(3);
          ring(W, H / 2, 10, 90, 0.6, COL.white); // the edge it comes in from
          break;
        case "check":
          ring(x, y, 20, 110, 0.7, COL.citron);
          ring(x, y, 10, 70, 0.5, COL.white);
          sparks(x, y, 14, [COL.citron, COL.white, COL.yg], 110, 0.7, 3);
          shake(2.5);
          break;
        case "checkEnd":
          ring(x, y, 60, 24, 0.4, COL.citron);
          break;
        case "bossDown":
          for (let i = 0; i < (v.calm ? 6 : 12); i++) burst(i * 0.11, x + rnd(-42, 42), y + rnd(-42, 42), v.bossFrag, false);
          burst(v.calm ? 0.7 : 1.35, x, y, v.bossFrag, true);
          shake(8);
          flash(0.3);
          if (e.score) float(x, y - 30, String(e.score), COL.citron);
          break;
        case "levelClear":
          if (e.noHit) float(W / 2, H / 2 - 10, "+1000", COL.citron);
          break;
        default:
          break;
      }
    }
  };

  v.clear = () => {
    for (const p of v.parts) p.on = false;
    for (const r of v.rings) r.on = false;
    for (const f of v.floats) f.on = false;
    for (const b of v.bursts) b.on = false;
    v.shake = 0;
    v.flash = 0;
    v.seenShotCount = 0;
    v.barGhost = 1;
    v.barName = "";
  };

  // -- drawing -------------------------------------------------------------
  v.draw = (ctx, state, opts = {}) => {
    const dt = clamp(opts.dt ?? 1 / 60, 0, 0.1);
    v.calm = !!opts.calm;
    v.t += dt;
    const S = getSprites(ctx.getTransform().a || 1);
    update(dt);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const s = S.scale;
    if (v.shake > 0.05 && !v.calm) {
      const a = Math.min(v.shake, 8);
      ctx.translate(Math.round(rnd(-a, a) * s) / s, Math.round(rnd(-a, a) * s) / s);
    }
    const g = { ctx, S, s, st: state, t: state.time ?? v.t };

    drawBackground(g);
    drawLaneWarnings(g);
    drawLandings(g);
    // The special's box and the boss bar sit in places the ship can reach, so they
    // go under the ship and the shots.
    drawSpecial(g);
    drawPickups(g);
    drawPieces(g);
    drawBossBar(g, dt);
    drawBeam(g);
    drawShots(g);
    drawEnemyShots(g);
    drawPlayer(g);
    drawParticles(g);
    drawFloats(g);

    if (v.flash > 0.01) {
      ctx.globalAlpha = v.flash;
      ctx.fillStyle = COL.white;
      ctx.fillRect(-20, -20, W + 40, H + 40);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    remember(state);
  };

  // cosmetic clocks, particles, rings, floats, delayed bursts
  function update(dt) {
    v.shake *= Math.exp(-dt * 8);
    v.flash = Math.max(0, v.flash - dt * 2.4);
    v.flashCool = Math.max(0, v.flashCool - dt);
    for (const p of v.parts) {
      if (!p.on) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.on = false;
        continue;
      }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const d = Math.exp(-dt * 1.6);
      p.vx *= d;
      p.vy *= p.g ? 1 : d;
    }
    for (const r of v.rings) if (r.on && (r.age += dt) >= r.life) r.on = false;
    for (const f of v.floats) if (f.on && (f.age += dt) >= 1.0) f.on = false;
    for (const b of v.bursts) {
      if (!b.on) continue;
      b.wait -= dt;
      if (b.wait <= 0) {
        b.on = false;
        explode(b.x, b.y, b.frag, b.big);
        if (b.big) shake(7);
      }
    }
  }

  function remember(state) {
    let n = 0;
    const es = state.enemyShots || [];
    for (let i = 0; i < es.length && n < 80; i++) {
      v.seenShots[n * 2] = es[i].x;
      v.seenShots[n * 2 + 1] = es[i].y;
      n++;
    }
    v.seenShotCount = n;
    const b = (state.pieces || []).find((p) => p.boss);
    if (b) v.bossFrag = b.type;
    if (state.player) {
      v.lastPlayer.x = state.player.x;
      v.lastPlayer.y = state.player.y;
    }
  }

  return v;

  // ---------------------------------------------------------------------
  // helpers that need the view's clock

  function blit(g, spr, cx, cy, alpha = 1, k = 1) {
    const { ctx, s } = g;
    const w = spr.w * k;
    const h = spr.h * k;
    if (alpha !== 1) ctx.globalAlpha = alpha;
    ctx.drawImage(spr.c, Math.round((cx - w / 2) * s) / s, Math.round((cy - h / 2) * s) / s, w, h);
    if (alpha !== 1) ctx.globalAlpha = 1;
  }

  function drawBackground(g) {
    const { ctx, S, s, t } = g;
    ctx.fillStyle = COL.ink;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // the board: the scroll is a whole number of device pixels so the squares do not shimmer
    const off = Math.round(((t * 20) % (SQ * 2)) * s) / s;
    for (let x = -off; x < W; x += SQ * 2) ctx.drawImage(S.checker.c, Math.round(x * s) / s, 0, S.checker.w, S.checker.h);
    // stars: three depths
    const sz = Math.max(1, 1 / s);
    let layer = -1;
    for (const st of v.stars) {
      const sp = [6, 12, 22][st.layer];
      let x = (st.x - t * sp) % (W + 8);
      if (x < 0) x += W + 8;
      if (st.layer !== layer) {
        layer = st.layer;
        ctx.globalAlpha = [0.22, 0.36, 0.55][layer];
        ctx.fillStyle = layer === 2 ? COL.white : COL.yg;
      }
      ctx.fillRect(Math.round(x * s) / s, Math.round(st.y * s) / s, sz, sz);
    }
    ctx.globalAlpha = 1;
  }

  // Every warning (lanes, landing squares, lines of fire) is white: citron and
  // green belong to the player's shots and the pickups, red to enemy shots.
  function drawLaneWarnings(g) {
    const { ctx, S, s, st } = g;
    const lanes = st.lanes;
    if (!lanes || !lanes.length) return;
    // a slow swell, 1.6 times a second at most, never an on/off flash
    const swell = 0.8 + 0.2 * Math.sin(v.t * TAU * 1.6);
    for (const l of lanes) {
      if (!(l.warn > 0)) continue;
      const y0 = l.lane * SQ;
      const w = clamp(l.warn, 0, 1);
      ctx.globalAlpha = (0.04 + 0.13 * w) * swell;
      for (let x = 0; x < W; x += SQ) ctx.drawImage(S.hatch.c, Math.round(x * s) / s, y0, S.hatch.w, S.hatch.h);
      ctx.globalAlpha = (0.03 + 0.04 * w) * swell;
      ctx.fillStyle = COL.white;
      ctx.fillRect(0, y0, W, SQ);
      ctx.globalAlpha = (0.3 + 0.6 * w) * swell;
      ctx.fillRect(0, y0, W, 1.5);
      ctx.fillRect(0, y0 + SQ - 1.5, W, 1.5);
      // a bar at each end, growing as the attack nears
      const e = 6 + 10 * w;
      ctx.fillRect(0, y0, 3, SQ);
      ctx.fillRect(W - 3, y0, 3, SQ);
      ctx.globalAlpha = (0.2 + 0.5 * w) * swell;
      ctx.fillRect(3, y0 + SQ / 2 - 1, e, 2);
      ctx.fillRect(W - 3 - e, y0 + SQ / 2 - 1, e, 2);
    }
    ctx.globalAlpha = 1;
  }

  // The square a knight is about to land on, and nothing else: it closes in while
  // the knight waits and gets a shadow while it is in the air.
  function drawLandings(g) {
    const { ctx, st } = g;
    for (const p of st.pieces || []) {
      if (p.type !== "knight") continue;
      const air = p.air > 0 ? p.air : 0;
      const w = air > 0.02 ? 1 : clamp(p.warn || 0, 0, 1);
      if (w < 0.05) continue;
      const x = p.landX;
      const y = p.landY;
      const h = (p.boss ? BOSS_SIZE * 0.48 : 18) + 6 * (1 - w);
      const L = p.boss ? 18 : 10;
      const T = p.boss ? 3 : 2;
      ctx.fillStyle = COL.white;
      ctx.globalAlpha = 0.04 + 0.1 * w;
      ctx.fillRect(x - h, y - h, h * 2, h * 2);
      ctx.globalAlpha = 0.25 + 0.65 * w;
      for (let k = 0; k < 4; k++) {
        const right = k & 1;
        const low = k & 2;
        ctx.fillRect(right ? x + h - L : x - h, low ? y + h - T : y - h, L, T);
        ctx.fillRect(right ? x + h - T : x - h, low ? y + h - L : y - h, T, L);
      }
      if (air > 0.02) {
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = COL.ink;
        ctx.beginPath();
        ctx.ellipse(x, y + h * 0.45, h * (0.75 - 0.25 * air), h * (0.28 - 0.08 * air), 0, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawPickups(g) {
    const { S, st, ctx } = g;
    for (const p of st.pickups || []) {
      const spr = S.art[{ fork: "tokenFork", skewer: "tokenSkewer", castle: "tokenCastle", crown: "tokenCrown" }[p.kind]];
      if (!spr) continue;
      const bob = Math.sin((p.age || 0) * 3 + p.id) * 2.5;
      const pulse = 0.5 + 0.5 * Math.sin(v.t * TAU * 1.1 + p.id);
      const glow = p.kind === "crown" ? S.glow.citron : p.kind === "skewer" ? S.glow.white : S.glow.spring;
      blit(g, glow, p.x, p.y + bob, 0.35 + 0.25 * pulse);
      const grow = clamp((p.age || 0) * 6, 0.3, 1);
      blit(g, spr, p.x, p.y + bob, 1, grow);
      if (p.kind === "crown") {
        ctx.globalAlpha = 0.5 * (1 - pulse);
        ctx.strokeStyle = COL.citron;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y + bob, 16 + 6 * pulse, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }

  // which sprite a piece uses
  function pieceArt(p, st, bossBishops) {
    const hot = st.boss && st.boss.maxHp > 0 && st.boss.hp / st.boss.maxHp < 0.5;
    if (p.boss) {
      switch (p.type) {
        case "rook":
          return hot ? "towerHot" : "tower";
        case "bishop":
          return bossBishops === 1 ? "bishopBossHot" : "bishopBoss";
        case "knight":
          return hot ? "knightBossHot" : "knightBoss";
        case "queen":
          return "queenBoss";
        case "king":
          return st.boss && st.boss.check ? "kingCheck" : "kingBoss";
        default:
          break;
      }
    }
    if (p.type === "pawn" && p.guard) return "guard";
    if (p.type === "king") return st.boss && st.boss.check ? "kingCheck" : "kingBoss";
    return p.type;
  }

  function drawPieces(g) {
    const { ctx, S, st } = g;
    const list = st.pieces || [];
    let bossBishops = 0;
    for (const p of list) if (p.boss && p.type === "bishop") bossBishops++;
    // small pieces first, bosses over them
    for (let pass = 0; pass < 2; pass++) {
      for (const p of list) {
        if (!!p.boss !== (pass === 1)) continue;
        const name = pieceArt(p, st, bossBishops);
        const def = S.pieces[name] || S.pieces.pawn;
        const warn = p.warn > 0 ? p.warn : 0;
        // two frames: a slow march, or the lit frame while an attack loads
        let f = Math.floor(v.t * (p.boss ? 1.6 : 2.4) + (p.id || 0) * 0.5) & 1;
        if (warn > 0.05 && !p.boss) f = 1;
        if (name === "kingCheck") f = Math.floor(v.t * 2.4) & 1;
        const air = p.air > 0 ? p.air : 0;
        const k = 1 + 0.32 * air;
        const x = p.x;
        const y = p.y - air * 20;

        if (warn > 0.05) telegraph(g, p, warn);
        if (p.carrier) {
          // a citron outline over a glow: shoot this one, it drops a special
          const pulse = 0.5 + 0.5 * Math.sin(v.t * TAU * 1.3 + (p.id || 0));
          def.edge ??= def.frames.map((spr) => outline(spr, COL.citron, S.scale));
          blit(g, S.glow.spring, x, y, 0.3 + 0.3 * pulse);
          blit(g, def.edge[f], x, y, 0.75 + 0.25 * pulse, k);
        }
        if (p.promoted) blit(g, S.glow.promoted, x, y, 0.5);
        if (name === "kingCheck") drawCheck(g, p);
        blit(g, def.frames[f], x, y, 1, k);
        if (warn > 0.05) {
          // glow the whole silhouette, swelling at most 2.5 times a second
          const hz = 1.2 + 1.3 * warn;
          blit(g, def.glow[f], x, y, clamp(warn, 0, 1) * (p.boss ? 0.2 : 0.6) * (0.55 + 0.45 * Math.sin(v.t * TAU * hz)), k);
        }
        // a boss is hit all the time: a light flash, or it would stay a white blob
        if (p.flash > 0) blit(g, def.flash[f], x, y, p.boss ? 0.25 : 0.85, k);
      }
    }
    ctx.globalAlpha = 1;
  }

  // What a piece is about to do, drawn as the line its shot will take.
  function telegraph(g, p, warn) {
    const { ctx, st } = g;
    if (p.boss ? p.type !== "bishop" : p.type === "pawn" || p.type === "knight") return;
    ctx.globalAlpha = 0.14 + 0.38 * clamp(warn, 0, 1);
    ctx.strokeStyle = COL.white;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    if (p.type === "rook") {
      ctx.moveTo(p.x - 14, p.y);
      ctx.lineTo(0, p.y);
    } else if (p.type === "bishop") {
      // a bishop fires along its own heading, the boss pair down both diagonals
      const r = p.boss ? 40 : 10;
      for (let d = -1; d <= 1; d += 2) {
        if (!p.boss && d !== p.dir) continue;
        ctx.moveTo(p.x - r, p.y + d * r);
        ctx.lineTo(p.x - r - 120, p.y + d * (r + 120));
      }
    } else if (p.type === "queen") {
      const dx = st.player.x - p.x;
      const dy = st.player.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      ctx.moveTo(p.x + (dx / d) * 18, p.y + (dy / d) * 18);
      ctx.lineTo(st.player.x, st.player.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // The king in check has to be unmistakable: a bright halo behind him, four
  // corner brackets round the square he is open on, and citron pawns' worth of
  // sparks orbiting. All of it moves at about once a second.
  function drawCheck(g, p) {
    const { ctx, S } = g;
    const pulse = 0.5 + 0.5 * Math.sin(v.t * TAU * 1.2);
    blit(g, S.glow.halo, p.x, p.y, 0.55 + 0.35 * pulse);
    blit(g, S.glow.haloWhite, p.x, p.y, 0.25 + 0.2 * pulse);
    const h = 56 + 4 * pulse;
    const L = 14;
    ctx.fillStyle = pulse > 0.5 ? COL.citron : COL.white;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x0 = p.x + sx * h;
      const y0 = p.y + sy * h;
      ctx.fillRect(sx < 0 ? x0 : x0 - L, sy < 0 ? y0 : y0 - 2, L, 2);
      ctx.fillRect(sx < 0 ? x0 : x0 - 2, sy < 0 ? y0 : y0 - L, 2, L);
    }
    ctx.fillStyle = COL.citron;
    for (let i = 0; i < 8; i++) {
      const a = v.t * 0.9 + (i * TAU) / 8;
      ctx.fillRect(Math.round(p.x + Math.cos(a) * 70) - 1.5, Math.round(p.y + Math.sin(a) * 70) - 1.5, 3, 3);
    }
  }

  function drawBeam(g) {
    const { ctx, st, s } = g;
    const b = st.beam;
    if (!b) return;
    const px = st.player ? st.player.x + 14 : 40;
    const grow = clamp(b.left * 7, 0, 1); // it thins out over its last moments
    const hh = (SQ * 0.46) * grow;
    const t = g.t;
    ctx.globalAlpha = 0.22 * grow;
    ctx.fillStyle = COL.spring;
    ctx.fillRect(px, b.y - hh - 3, W - px, hh * 2 + 6);
    ctx.globalAlpha = 0.9 * grow;
    ctx.fillStyle = COL.citron;
    ctx.fillRect(px, b.y - hh * 0.5, W - px, hh);
    ctx.globalAlpha = grow;
    ctx.fillStyle = COL.white;
    ctx.fillRect(px, b.y - hh * 0.2, W - px, Math.max(1.5, hh * 0.4));
    // dashes streaming down the beam
    ctx.globalAlpha = 0.9 * grow;
    ctx.fillStyle = COL.ink;
    const off = (t * 420) % 40;
    for (let x = px - 40 + off; x < W; x += 40) {
      const xx = Math.max(px, x);
      const ww = Math.min(x + 8, W) - xx;
      if (ww > 0) ctx.fillRect(Math.round(xx * s) / s, b.y - 0.75, ww, 1.5);
    }
    ctx.globalAlpha = 1;
  }

  function drawShots(g) {
    const { ctx, S, s, st } = g;
    const list = st.shots || [];
    // The plain shot is three rectangles, drawn by colour in two passes: that is
    // several times cheaper than one image per shot, and there can be many.
    const q = (n) => Math.round(n * s) / s;
    ctx.fillStyle = COL.citron;
    for (const sh of list) {
      if (sh.kind === "fork") continue;
      const x = sh.x - 5;
      const y = q(sh.y - 3);
      ctx.fillRect(q(x + 4), y, q(x + 8) - q(x + 4), 6);
      ctx.fillRect(q(x), y + 2, q(x + 4) - q(x), 2);
    }
    ctx.fillStyle = "#fbffc9";
    for (const sh of list) if (sh.kind !== "fork") ctx.fillRect(q(sh.x + 3), q(sh.y - 3), q(sh.x + 5) - q(sh.x + 3), 6);
    for (const sh of list) {
      if (sh.kind !== "fork") continue;
      // sixteen baked headings are plenty for a three-way split
      const k = Math.round(((Math.atan2(sh.vy, sh.vx) + TAU) % TAU) / (TAU / 16)) % 16;
      const spr = S.forkTurned[k] || (S.forkTurned[k] = rotated(S.art.fork, (k * TAU) / 16, s));
      blit(g, spr, sh.x, sh.y);
    }
  }

  // Their size is the hit size (a small one is 10 units, a heavy one 18). The
  // small ones are plain rectangles, batched by colour; the few heavy ones are
  // pictures.
  function drawEnemyShots(g) {
    const { ctx, S, s, st } = g;
    const list = st.enemyShots || [];
    const q = (n) => Math.round(n * s) / s;
    ctx.fillStyle = COL.red;
    for (const e of list) {
      if (e.kind === "heavy") continue;
      const x = e.x - 5;
      const y = e.y - 5;
      ctx.fillRect(q(x + 2), q(y), q(x + 8) - q(x + 2), 10);
      ctx.fillRect(q(x), q(y + 2), 10, q(y + 8) - q(y + 2));
    }
    ctx.fillStyle = "#ffd9d9";
    for (const e of list) {
      if (e.kind === "heavy") continue;
      ctx.fillRect(q(e.x - 1), q(e.y - 3), 2, 6);
      ctx.fillRect(q(e.x - 3), q(e.y - 1), 6, 2);
    }
    for (const e of list) if (e.kind === "heavy") blit(g, S.art.heavyShot, e.x, e.y);
  }

  function drawPlayer(g) {
    const { ctx, S, st } = g;
    const pl = st.player;
    if (!pl || pl.dead) return;
    let alpha = 1;
    // safe after a hit: there and gone five times a second, not a dimmed ship
    if (pl.safe > 0) alpha = v.calm ? 0.6 : Math.floor(v.t * 10) & 1 ? 0.15 : 1;
    const x = pl.x;
    const y = pl.y;
    // exhaust, longer while moving right
    const moving = clamp((x - v.prevPx) * 40, 0, 1);
    v.prevPx = x;
    const fr = (Math.floor(v.t * 14) % 3) | 0;
    const flame = S.art["flame" + (moving > 0.2 ? 2 : fr === 2 ? 1 : fr)];
    ctx.globalAlpha = alpha;
    // one flame at the tip of each leg of the A
    blit(g, flame, x - 18 - flame.w / 2 + 3, y - 11, alpha);
    blit(g, flame, x - 18 - flame.w / 2 + 3, y + 11, alpha);
    blit(g, S.art.ship, x, y, alpha);
    ctx.globalAlpha = 1;

    if (pl.castle > 0) {
      // a cage shaped like a rook; it blinks in its last second so the end is no surprise
      const ending = pl.castle < 1 ? (Math.floor(v.t * 6) & 1 ? 0.45 : 1) : 1;
      blit(g, S.art.shield, x, y - 1, 0.9 * ending);
    }
    if (pl.charge > 0.01) {
      const r = 21;
      ctx.lineWidth = 2;
      ctx.strokeStyle = COL.white;
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = pl.charge > 0.97 ? COL.citron : COL.white;
      ctx.beginPath();
      ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(pl.charge, 0, 1));
      ctx.stroke();
      if (pl.charge > 0.97) {
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.arc(x, y, r + 4, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawParticles(g) {
    const { ctx, S, s } = g;
    // rings (round, or a square for a knight's landing)
    for (const r of v.rings) {
      if (!r.on) continue;
      const u = r.age / r.life;
      const rad = r.r0 + (r.r1 - r.r0) * (1 - (1 - u) * (1 - u));
      ctx.globalAlpha = 0.9 * (1 - u);
      ctx.strokeStyle = r.col;
      ctx.lineWidth = 2 * (1 - u * 0.6);
      if (r.sq) ctx.strokeRect(r.x - rad, r.y - rad, rad * 2, rad * 2);
      else {
        ctx.beginPath();
        ctx.arc(r.x, r.y, rad, 0, TAU);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // sparks: full strength, fading only in the last quarter second (alpha changes are the costly part)
    let col = "";
    let alpha = 1;
    const sz0 = 1.5 / s;
    for (const p of v.parts) {
      if (!p.on || p.frag) continue;
      const left = p.life - p.age;
      const fade = left < 0.25 ? Math.round((left / 0.25) * 4) / 4 : 1;
      if (fade !== alpha) ctx.globalAlpha = alpha = fade;
      if (p.col !== col) ctx.fillStyle = col = p.col;
      const sz = p.sz > sz0 ? p.sz : sz0;
      ctx.fillRect(Math.round((p.x - sz / 2) * s) / s, Math.round((p.y - sz / 2) * s) / s, sz, sz);
    }
    // shards spin through 16 baked headings: a rotated draw per shard is far dearer than a plain one
    for (const p of v.parts) {
      if (!p.on || !p.frag) continue;
      const left = p.life - p.age;
      const fade = left < 0.25 ? Math.round((left / 0.25) * 4) / 4 : 1;
      if (fade !== alpha) ctx.globalAlpha = alpha = fade;
      const name = S.frags[p.frag] ? p.frag : "shard";
      const turns = S.fragTurned[name] || (S.fragTurned[name] = new Array(16).fill(null));
      const k = Math.round((((p.rot % TAU) + TAU) % TAU) / (TAU / 16)) & 15;
      const spr = turns[k] || (turns[k] = rotated(S.frags[name], (k * TAU) / 16, s));
      blit(g, spr, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawFloats(g) {
    const { ctx, S, s } = g;
    for (const f of v.floats) {
      if (!f.on) continue;
      const w = S.word(f.text, f.col);
      const y = f.y - f.age * 22;
      const x = clamp(f.x, w.fill.w / 2 + 2, W - w.fill.w / 2 - 2);
      ctx.globalAlpha = clamp((1 - f.age) * 3, 0, 1);
      ctx.drawImage(w.both.c, Math.round((x - w.fill.w / 2) * s) / s, Math.round((y - w.fill.h / 2) * s) / s, w.both.w, w.both.h);
    }
    ctx.globalAlpha = 1;
  }

  // The boss bar: a bordered bar with ticks every tenth, a white ghost that
  // trails behind damage, and a steady citron frame while the king is in check.
  function drawBossBar(g, dt) {
    const { ctx, st } = g;
    const b = st.boss;
    if (!b || !(b.maxHp > 0)) {
      v.barGhost = 1;
      v.barName = "";
      return;
    }
    if (v.barName !== b.name) {
      v.barName = b.name;
      v.barGhost = b.hp / b.maxHp;
    }
    const frac = clamp(b.hp / b.maxHp, 0, 1);
    v.barGhost = v.barGhost > frac ? Math.max(frac, v.barGhost - dt * 0.35) : frac;
    const bw = 220;
    const bh = 7;
    const x = (W - bw) / 2;
    const y = 8;
    ctx.fillStyle = "rgba(6,6,9,0.75)";
    ctx.fillRect(x - 3, y - 3, bw + 6, bh + 6);
    ctx.fillStyle = "#0b2a1d";
    ctx.fillRect(x, y, bw, bh);
    ctx.fillStyle = COL.white;
    ctx.fillRect(x, y, bw * v.barGhost, bh);
    ctx.fillStyle = b.check ? COL.citron : COL.spring;
    ctx.fillRect(x, y, bw * frac, bh);
    ctx.fillStyle = "rgba(6,6,9,0.9)";
    for (let i = 1; i < 10; i++) ctx.fillRect(x + (bw * i) / 10 - 0.5, y, 1, bh);
    // the frame: a thin line, thick brackets at the ends
    ctx.fillStyle = b.check ? COL.citron : COL.white;
    ctx.globalAlpha = b.check ? 1 : 0.75;
    ctx.fillRect(x - 3, y - 3, bw + 6, 1);
    ctx.fillRect(x - 3, y + bh + 2, bw + 6, 1);
    ctx.fillRect(x - 3, y - 3, 2, bh + 6);
    ctx.fillRect(x + bw + 1, y - 3, 2, bh + 6);
    ctx.globalAlpha = 1;
  }

  // The held special's icon and how many are left, bottom left. With none left it
  // says what holding the button does: HOLD, for a heart.
  function drawSpecial(g) {
    const { ctx, S, st } = g;
    const sp = st.special;
    if (!sp) return;
    const x = 6;
    const y = H - 28;
    const pl = st.player;
    const dim = pl && pl.x < 90 && pl.y > H - 46 ? 0.3 : 1; // the ship is on top of it
    ctx.fillStyle = sp.kind ? KIND_COLOR[sp.kind] : COL.white;
    const offer = !sp.kind && st.lives > 1;
    ctx.globalAlpha = dim * (sp.kind ? 0.9 : offer ? 0.55 : 0.3);
    ctx.fillRect(x, y, 58, 1);
    ctx.fillRect(x, y + 21, 58, 1);
    ctx.fillRect(x, y, 1, 22);
    ctx.fillRect(x + 57, y, 1, 22);
    ctx.globalAlpha = dim;
    if (offer) {
      const hold = S.word("HOLD", COL.white);
      const life = S.word("\u2665", COL.spring);
      ctx.drawImage(hold.both.c, x + 6, y + 6, hold.both.w, hold.both.h);
      ctx.drawImage(life.both.c, x + 42, y + 6, life.both.w, life.both.h);
    }
    if (sp.kind) {
      const icon = S.icons[sp.kind];
      blit(g, icon, x + 6 + icon.w / 2, y + 11, dim);
      const w = S.word("x" + sp.count, COL.white);
      ctx.globalAlpha = dim;
      ctx.drawImage(w.both.c, x + 32, y + 6, w.both.w, w.both.h);
    }
    ctx.globalAlpha = 1;
  }
}
