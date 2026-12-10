// King's Gambit: the five levels and five bosses as plain data. The engine reads
// this and never hard-codes a wave, so tuning a level means editing a list here.
//
// A level is a timed list of entries. Each entry says "at this second, put this
// piece on this lane". The scripts below are built with a tiny builder so a
// level reads top to bottom like a score: wait, then place.
//
//   { at, piece, lane, dx?, dir?, drop? }
//     piece: "pawn" | "knight" | "bishop" | "rook" | "queen" | "crown"
//     dx:    extra distance to the right of the edge, to stagger a rank
//     dir:   bishops only, +1 starts heading down, -1 up
//     drop:  the special this piece carries ("fork" | "skewer" | "castle")
//
// Pieces enter from the right edge, so something is always on screen within a
// second or so of the last thing leaving. The pacing rule used while writing
// these: never more than about 2 seconds between two entries.

import { LEVEL_NAMES, BOSS_NAMES } from "./config.js";

function script(build) {
  const entries = [];
  let t = 0;
  const add = (piece, lane, extra) => {
    entries.push({ at: Math.round(t * 1000) / 1000, piece, lane, ...extra });
  };
  const api = {
    wait(d) {
      t += d;
      return api;
    },
    // `stagger` pushes each pawn that many units further right than the last.
    pawns(lanes, opts) {
      const step = (opts && opts.stagger) || 0;
      lanes.forEach((l, i) => add("pawn", l, { dx: i * step }));
      return api;
    },
    // A wall: a pawn on every lane but the gap(s), so there is always a way through.
    wall(gaps) {
      for (let l = 0; l < 8; l++) if (!gaps.includes(l)) add("pawn", l, { dx: 0 });
      return api;
    },
    knight: (lane, extra) => (add("knight", lane, extra), api),
    bishop: (lane, dir, extra) => (add("bishop", lane, { dir, ...extra }), api),
    rook: (lane, extra) => (add("rook", lane, extra), api),
    queen: (lane, extra) => (add("queen", lane, extra), api),
    crown: (lane) => (add("crown", lane), api),
    // Marks the entry just placed as a glowing carrier.
    drop(kind) {
      entries[entries.length - 1].drop = kind;
      return api;
    },
  };
  build(api);
  return entries;
}

// Per-level tuning the pieces read. Difficulty rises through combinations, and
// only gently through these numbers.
//   pawnSpeed, knightWait (seconds of warning before a jump), bishopEvery
//   (seconds between shots), rookShots (shots before it leaves), queenFan
//   (extra flank shots), shotSpeed (scale for small enemy shots).
const TUNE = [
  { pawnSpeed: 46, knightWait: 1.0, bishopEvery: 3.4, rookShots: 1, queenFan: 0, shotSpeed: 0.9 },
  { pawnSpeed: 58, knightWait: 0.85, bishopEvery: 2.9, rookShots: 1, queenFan: 0, shotSpeed: 0.95 },
  { pawnSpeed: 62, knightWait: 0.75, bishopEvery: 2.6, rookShots: 2, queenFan: 0, shotSpeed: 1 },
  { pawnSpeed: 66, knightWait: 0.7, bishopEvery: 2.4, rookShots: 2, queenFan: 1, shotSpeed: 1.05 },
  { pawnSpeed: 74, knightWait: 0.6, bishopEvery: 2.1, rookShots: 2, queenFan: 1, shotSpeed: 1.1 },
];

const level1 = script((s) => {
  s.pawns([3])
    .wait(1.6).pawns([1, 5])
    .wait(1.9).pawns([2, 6]).drop("fork")
    .wait(1.9).knight(2)
    .wait(1.8).pawns([0, 4])
    .wait(1.9).pawns([3, 6], { stagger: 16 })
    .wait(1.8).knight(5).drop("castle")
    .wait(1.9).pawns([1, 7])
    .wait(1.9).pawns([2, 4])
    .wait(1.7).pawns([3, 6])
    .wait(1.9).pawns([0, 5])
    .wait(1.8).pawns([1, 3, 6]).drop("skewer")
    .wait(2.0).pawns([6, 7])
    .wait(1.8).pawns([2, 5])
    .wait(1.8).pawns([0, 4])
    .wait(1.9).knight(4).drop("fork")
    .wait(1.7).pawns([1, 6])
    .wait(1.8).pawns([3, 5]);
});

const level2 = script((s) => {
  s.knight(1)
    .wait(0.9).bishop(6, -1)
    .wait(1.7).pawns([2, 4])
    .wait(1.4).bishop(1, 1)
    .wait(1.7).knight(5).drop("skewer")
    .wait(1.6).pawns([0, 3, 6])
    .wait(1.5).bishop(4, -1)
    .wait(1.7).knight(2).pawns([6])
    .wait(1.7).pawns([1, 5, 7]).drop("fork")
    .wait(1.5).crown(3)
    .wait(1.2).bishop(0, 1).bishop(7, -1)
    .wait(2.0).wall([2])
    .wait(1.8).knight(4)
    .wait(1.4).knight(1).pawns([5, 6])
    .wait(1.7).bishop(3, 1).drop("castle")
    .wait(1.8).pawns([0, 2, 4, 6])
    .wait(1.6).knight(6).bishop(2, -1)
    .wait(1.8).pawns([1, 3, 5, 7])
    .wait(1.6).knight(3);
});

const level3 = script((s) => {
  s.rook(2)
    .wait(1.4).pawns([5, 6])
    .wait(1.5).wall([4])
    .wait(1.9).knight(1).drop("castle")
    .wait(1.4).rook(6)
    .wait(1.6).pawns([0, 3, 7])
    .wait(1.5).bishop(5, -1)
    .wait(1.7).wall([1, 2]).drop("fork")
    .wait(1.9).rook(3)
    .wait(1.6).knight(6)
    .wait(1.4).pawns([2, 4, 6])
    .wait(1.7).rook(0).knight(5)
    .wait(1.8).wall([6])
    .wait(1.9).bishop(2, 1).bishop(6, -1).drop("skewer")
    .wait(1.8).rook(4)
    .wait(1.5).pawns([0, 1, 7])
    .wait(1.6).knight(3).knight(7)
    .wait(1.8).wall([3])
    .wait(1.9).rook(1).rook(6)
    .wait(1.4).pawns([4, 5]);
});

const level4 = script((s) => {
  s.queen(2)
    .wait(1.4).pawns([1, 4, 6])
    .wait(1.5).knight(5)
    .wait(1.4).bishop(0, 1)
    .wait(1.5).rook(6).drop("skewer")
    .wait(1.6).wall([3])
    .wait(1.8).knight(1).crown(4)
    .wait(1.4).bishop(7, -1)
    .wait(1.6).pawns([2, 5, 7])
    .wait(1.5).rook(1)
    .wait(1.7).queen(5).drop("fork")
    .wait(1.6).knight(3).knight(6)
    .wait(1.5).wall([0])
    .wait(1.9).bishop(2, 1).bishop(5, -1)
    .wait(1.7).rook(4)
    .wait(1.5).pawns([1, 3, 6])
    .wait(1.6).queen(0).drop("castle")
    .wait(1.7).knight(2).rook(7)
    .wait(1.7).wall([5])
    .wait(1.9).bishop(3, -1).knight(1)
    .wait(1.5).pawns([0, 4, 6]);
});

const level5 = script((s) => {
  s.wall([3])
    .wait(1.6).knight(1).knight(6)
    .wait(1.4).rook(4)
    .wait(1.5).bishop(0, 1).bishop(7, -1)
    .wait(1.6).pawns([2, 5]).drop("skewer")
    .wait(1.4).wall([5])
    .wait(1.7).queen(3)
    .wait(1.5).knight(2).pawns([6, 7])
    .wait(1.4).rook(1).rook(6)
    .wait(1.6).wall([2]).drop("fork")
    .wait(1.8).knight(4).bishop(1, 1)
    .wait(1.4).pawns([0, 3, 5]);
});

export const LEVELS = [level1, level2, level3, level4, level5].map((entries, i) => ({
  name: LEVEL_NAMES[i],
  entries,
  length: entries[entries.length - 1].at,
  tune: TUNE[i],
}));

// Bosses. `id` picks the behaviour in the engine; the numbers here are the knobs.
//   hp:       total hit points (the pair of Bishops share theirs)
//   phase2:   the hp fraction below which the boss gets harder
export const BOSSES = [
  {
    id: "tower",
    name: BOSS_NAMES[0],
    hp: 40,
    homeX: 410,
    slide: 230, // slide speed between lanes
    lightUp: 1.1, // how long the lane it will use glows before it moves
    charge: 0.8, // glow before firing
    rest: 1.5,
    shotSpeed: 150,
    phase2: 0.25,
  },
  {
    id: "bishops",
    name: BOSS_NAMES[1],
    hp: 90, // 45 each
    speed: 72,
    survivorSpeed: 1.7, // the survivor moves this much faster
    fireEvery: 2.5,
    survivorFireEvery: 1.7,
    charge: 0.6,
    shotSpeed: 115,
    phase2: 0,
  },
  {
    id: "knight",
    name: BOSS_NAMES[2],
    hp: 90,
    wait: 0.95,
    wait2: 0.7,
    jump: 0.7,
    shotSpeed: 110,
    phase2: 0.5,
  },
  {
    id: "queen",
    name: BOSS_NAMES[3],
    hp: 170,
    homeX: 420,
    dash: 300, // lane sweep speed
    diag: 220,
    warn: 0.85,
    fanWarn: 0.7,
    shotSpeed: 125,
    phase2: 0.5,
  },
  {
    id: "king",
    name: BOSS_NAMES[4],
    hp: 70,
    homeX: 410,
    pawns: 6, // first ring; one fewer after each check
    orbitR: 78,
    orbitSpeed: 1.0,
    diveEvery: 2.3, // a pawn breaks away this often
    checkSeconds: 5,
    fireEvery: 2.8,
    shotSpeed: 115,
    phase2: 0.5,
  },
];
