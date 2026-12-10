// King's Gambit: the numbers the rules (engine.js, levels.js) and the drawing
// (render.js, KingsGambit.js) share. Every enemy is a chess piece that attacks
// the way that piece moves; distances are in field units, times in seconds.

// The field, and the board it is laid out on: 8 lanes, like a board's 8 ranks.
export const W = 500;
export const H = 320;
export const SQ = 40;
export const laneY = (lane) => (lane + 0.5) * SQ;

// The rules advance in steps of this length whatever the frame rate, so a slow
// phone and a fast monitor play the same game.
export const STEP = 1 / 120;
export const MAX_FRAME = 0.1;

export const PLAYER = {
  w: 30,
  h: 24,
  hitW: 18,
  hitH: 12,
  speed: 190,
  maxX: W * 0.7,
  lives: 3,
  maxLives: 5,
  safe: 1.5, // blinking safety after a hit
  fireEvery: 0.2,
};

// hp, the drawn and hit size, and the score: chess values times 100.
export const PIECES = {
  pawn: { hp: 1, size: 24, score: 100 },
  knight: { hp: 2, size: 30, score: 300 },
  bishop: { hp: 2, size: 30, score: 300 },
  rook: { hp: 4, size: 30, score: 500 },
  queen: { hp: 5, size: 32, score: 900 },
};
export const BOSS_SIZE = 100;
export const BOSS_SCORES = [1500, 2000, 2500, 3000, 5000];
export const NO_HIT_BONUS = 1000;

// The one kind of special held at a time: how many a pickup gives.
export const SPECIALS = {
  fork: { perPickup: 3 },
  skewer: { perPickup: 2 },
  castle: { perPickup: 1, seconds: 4 },
};
export const START_SPECIAL = { kind: "fork", count: 2 };
export const MAX_SPECIALS = 9;

// With no special left, holding the button this long gives up a life to clear
// the board.
export const GAMBIT_HOLD = 0.7;

export const LEVEL_NAMES = [
  "The Pawns",
  "The Minor Pieces",
  "The Open File",
  "The Attack",
  "The Endgame",
];
export const BOSS_NAMES = [
  "The Tower",
  "The Bishops",
  "The Black Knight",
  "The Queen",
  "The King",
];

export const HIGHSCORE_KEY = "kings-gambit-highscore";
