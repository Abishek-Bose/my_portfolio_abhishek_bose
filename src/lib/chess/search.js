// The thinking part of the chess game.
//
// rules.js is the slow, careful referee. This file keeps its own fast board
// (a 0x88 grid with make and unmake, so no objects are built while searching)
// and a classic alpha-beta search around it. It is checked against rules.js
// by perft counts and by comparing legal moves over many random positions, so
// the two can never quietly disagree.
//
// Squares inside this file are "0x88" numbers: row * 16 + column, with row 0
// the eighth rank. Pieces are numbers: type 1..6 (pawn, knight, bishop, rook,
// queen, king) plus 8 for Black, and 0 for an empty square.

import { legalMoves } from "./rules.js";

const PAWN = 1;
const KNIGHT = 2;
const BISHOP = 3;
const ROOK = 4;
const QUEEN = 5;
const KING = 6;

const INF = 32000;
const MATE = 30000;
const MATE_BOUND = MATE - 200;
const MAXPLY = 96;
const MAXSP = MAXPLY + 8;
const REP_SIZE = 2048;
const TT_BITS = 19;
const TT_MASK = (1 << TT_BITS) - 1;

// A move is one integer: from (7 bits), to (7 bits), promotion type (3 bits)
// and the flags below shifted up by 17.
const F_CAPTURE = 1;
const F_EP = 2;
const F_CASTLE = 4;
const F_DOUBLE = 8;
const mk = (from, to, promo, flags) => from | (to << 7) | (promo << 14) | (flags << 17);

const CODE = {
  P: 1, N: 2, B: 3, R: 4, Q: 5, K: 6,
  p: 9, n: 10, b: 11, r: 12, q: 13, k: 14,
};

// A small seeded random number generator. The same one makes the hashing
// numbers (with a fixed seed) and the variety in the computer's choices.
function makeRandom(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ----------------------------------------------------------------- hashing

const Z1 = new Int32Array(16 * 128);
const Z2 = new Int32Array(16 * 128);
const ZC1 = new Int32Array(16);
const ZC2 = new Int32Array(16);
const ZE1 = new Int32Array(8);
const ZE2 = new Int32Array(8);
let ZS1 = 0;
let ZS2 = 0;
{
  const rnd = makeRandom(0x5eed1234);
  const word = () => (rnd() * 4294967296) | 0;
  for (let i = 0; i < Z1.length; i++) {
    Z1[i] = word();
    Z2[i] = word();
  }
  for (let i = 0; i < 16; i++) {
    ZC1[i] = word();
    ZC2[i] = word();
  }
  for (let i = 0; i < 8; i++) {
    ZE1[i] = word();
    ZE2[i] = word();
  }
  ZS1 = word();
  ZS2 = word();
}

// ------------------------------------------------------------------ tables

const MAT_MG = [0, 100, 320, 335, 500, 950, 0];
const MAT_EG = [0, 115, 300, 320, 530, 980, 0];
const PHASE_W = [0, 0, 1, 1, 2, 4, 0];

// Piece-square values come from simple formulas (how central, how far
// advanced, how safe), so every number has a reason and can be tuned by
// changing a formula instead of 64 numbers. `rank` counts from the piece's
// own back rank (0) to the far side (7).
function placement(type, rank, file, endgame) {
  const centre = Math.min(file, 7 - file) + Math.min(rank, 7 - rank); // 0..6
  const wing = file === 0 || file === 7;
  switch (type) {
    case PAWN: {
      if (rank === 0 || rank === 7) return 0;
      if (endgame) return [0, 0, 4, 10, 22, 42, 75][rank];
      let v = rank * 4;
      if (file === 3 || file === 4) v += rank === 3 || rank === 4 ? 24 : rank === 2 ? 10 : 4;
      else if (file === 2 || file === 5) v += 5;
      else if (wing) v -= 6;
      return v;
    }
    case KNIGHT:
      return endgame
        ? 8 * centre - 20
        : 10 * centre - 26 - (rank === 0 ? 6 : 0) - (wing ? 10 : 0);
    case BISHOP:
      return endgame ? 4 * centre - 8 : 5 * centre - 10 - (rank === 0 ? 8 : 0);
    case ROOK: {
      if (endgame) return rank === 6 ? 10 : 0;
      let v = file === 3 || file === 4 ? 6 : file === 2 || file === 5 ? 3 : 0;
      if (rank === 6) v += 14;
      return v;
    }
    case QUEEN:
      return endgame ? 5 * centre - 10 : 3 * centre - 8;
    default:
      // King: tuck it into a corner early, bring it to the middle late.
      if (endgame) return 12 * centre - 30;
      if (rank === 0) return file <= 2 || file >= 6 ? 28 : 0;
      return -30 * rank;
  }
}

const VAL_MG = new Int16Array(16 * 128);
const VAL_EG = new Int16Array(16 * 128);
for (let colour = 0; colour < 2; colour++) {
  for (let type = 1; type <= 6; type++) {
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const rank = colour === 0 ? 7 - r : r;
        const sign = colour === 0 ? 1 : -1;
        const at = ((colour << 3) | type) * 128 + r * 16 + f;
        VAL_MG[at] = sign * (MAT_MG[type] + placement(type, rank, f, false));
        VAL_EG[at] = sign * (MAT_EG[type] + placement(type, rank, f, true));
      }
    }
  }
}

// Castling rights that vanish when a piece moves from, or to, a square.
// Bits: 1 = white kingside, 2 = white queenside, 4 = black kingside, 8 = black queenside.
const CASTLE_MASK = new Uint8Array(128).fill(15);
CASTLE_MASK[116] = 12;
CASTLE_MASK[119] = 14;
CASTLE_MASK[112] = 13;
CASTLE_MASK[4] = 3;
CASTLE_MASK[7] = 11;
CASTLE_MASK[0] = 7;

const KNIGHT_OFFSETS = [-33, -31, -18, -14, 14, 18, 31, 33];
const KING_OFFSETS = [-17, -16, -15, -1, 1, 15, 16, 17];
const DIAGONALS = [-17, -15, 15, 17];
const STRAIGHTS = [-16, -1, 1, 16];

// ------------------------------------------------------------ board state

const B = new Int8Array(128);
let stm = 0;
let castle = 0;
let epSq = -1;
let half = 0;
let h1 = 0;
let h2 = 0;
let mg = 0;
let eg = 0;
let phase = 0;
let kingA = 0; // white king square
let kingB = 0; // black king square
let npmW = 0; // white knights, bishops, rooks, queens
let npmB = 0;

let sp = 0;
const S_H1 = new Int32Array(MAXSP);
const S_H2 = new Int32Array(MAXSP);
const S_MG = new Int32Array(MAXSP);
const S_EG = new Int32Array(MAXSP);
const S_PH = new Int32Array(MAXSP);
const S_CAS = new Int32Array(MAXSP);
const S_EP = new Int32Array(MAXSP);
const S_HALF = new Int32Array(MAXSP);
const S_KA = new Int32Array(MAXSP);
const S_KB = new Int32Array(MAXSP);
const S_NA = new Int32Array(MAXSP);
const S_NB = new Int32Array(MAXSP);
const S_CAP = new Int8Array(MAXSP);

// Hashes of every position since the game began, then the search path. A
// repeat found inside the search is scored as a draw straight away.
const REP1 = new Int32Array(REP_SIZE);
const REP2 = new Int32Array(REP_SIZE);
let repLen = 0;

function kingOf(side) {
  return side === 0 ? kingA : kingB;
}

function attacked(sq, by) {
  if (by === 0) {
    let p = sq + 15;
    if (!(p & 0x88) && B[p] === 1) return true;
    p = sq + 17;
    if (!(p & 0x88) && B[p] === 1) return true;
  } else {
    let p = sq - 15;
    if (!(p & 0x88) && B[p] === 9) return true;
    p = sq - 17;
    if (!(p & 0x88) && B[p] === 9) return true;
  }
  const hi = by << 3;
  const knight = hi | KNIGHT;
  for (let i = 0; i < 8; i++) {
    const t = sq + KNIGHT_OFFSETS[i];
    if (!(t & 0x88) && B[t] === knight) return true;
  }
  const king = hi | KING;
  for (let i = 0; i < 8; i++) {
    const t = sq + KING_OFFSETS[i];
    if (!(t & 0x88) && B[t] === king) return true;
  }
  const rook = hi | ROOK;
  const bishop = hi | BISHOP;
  const queen = hi | QUEEN;
  for (let i = 0; i < 4; i++) {
    const d = STRAIGHTS[i];
    let t = sq + d;
    while (!(t & 0x88)) {
      const p = B[t];
      if (p !== 0) {
        if (p === rook || p === queen) return true;
        break;
      }
      t += d;
    }
  }
  for (let i = 0; i < 4; i++) {
    const d = DIAGONALS[i];
    let t = sq + d;
    while (!(t & 0x88)) {
      const p = B[t];
      if (p !== 0) {
        if (p === bishop || p === queen) return true;
        break;
      }
      t += d;
    }
  }
  return false;
}

// The en passant file counts toward the hash only when a pawn of the side to
// move stands ready to take, matching how repeated positions are judged.
function epFile(square, side) {
  if (square < 0) return -1;
  const row = side === 0 ? square + 16 : square - 16;
  const pawn = (side << 3) | PAWN;
  if (!((row - 1) & 0x88) && B[row - 1] === pawn) return square & 7;
  if (!((row + 1) & 0x88) && B[row + 1] === pawn) return square & 7;
  return -1;
}

function addPiece(p, sq) {
  B[sq] = p;
  const at = p * 128 + sq;
  h1 ^= Z1[at];
  h2 ^= Z2[at];
  mg += VAL_MG[at];
  eg += VAL_EG[at];
  const t = p & 7;
  phase += PHASE_W[t];
  if (t > PAWN && t < KING) {
    if (p < 8) npmW++;
    else npmB++;
  }
}

function removePiece(p, sq) {
  B[sq] = 0;
  const at = p * 128 + sq;
  h1 ^= Z1[at];
  h2 ^= Z2[at];
  mg -= VAL_MG[at];
  eg -= VAL_EG[at];
  const t = p & 7;
  phase -= PHASE_W[t];
  if (t > PAWN && t < KING) {
    if (p < 8) npmW--;
    else npmB--;
  }
}

function movePiece(p, from, to) {
  B[from] = 0;
  B[to] = p;
  const a = p * 128 + from;
  const b = p * 128 + to;
  h1 ^= Z1[a] ^ Z1[b];
  h2 ^= Z2[a] ^ Z2[b];
  mg += VAL_MG[b] - VAL_MG[a];
  eg += VAL_EG[b] - VAL_EG[a];
}

function saveState(captured) {
  S_H1[sp] = h1;
  S_H2[sp] = h2;
  S_MG[sp] = mg;
  S_EG[sp] = eg;
  S_PH[sp] = phase;
  S_CAS[sp] = castle;
  S_EP[sp] = epSq;
  S_HALF[sp] = half;
  S_KA[sp] = kingA;
  S_KB[sp] = kingB;
  S_NA[sp] = npmW;
  S_NB[sp] = npmB;
  S_CAP[sp] = captured;
}

function restoreState() {
  sp--;
  h1 = S_H1[sp];
  h2 = S_H2[sp];
  mg = S_MG[sp];
  eg = S_EG[sp];
  phase = S_PH[sp];
  castle = S_CAS[sp];
  epSq = S_EP[sp];
  half = S_HALF[sp];
  kingA = S_KA[sp];
  kingB = S_KB[sp];
  npmW = S_NA[sp];
  npmB = S_NB[sp];
}

// Plays a move. If it leaves the mover's own king attacked, the board is put
// back and false comes back, which is how pseudo-legal moves get filtered.
function make(m) {
  const from = m & 127;
  const to = (m >> 7) & 127;
  const promo = (m >> 14) & 7;
  const flags = m >> 17;
  const side = stm;
  const piece = B[from];
  let captured = B[to];

  let capSq = to;
  if (flags & F_EP) {
    capSq = side === 0 ? to + 16 : to - 16;
    captured = B[capSq];
  }
  saveState(captured);
  sp++;

  // Take the old en passant part out of the hash (the board is still unchanged).
  const oldFile = epFile(epSq, side);
  if (oldFile >= 0) {
    h1 ^= ZE1[oldFile];
    h2 ^= ZE2[oldFile];
  }
  const oldCastle = castle;

  half++;
  if ((piece & 7) === PAWN || captured !== 0) half = 0;
  if (captured !== 0) removePiece(captured, capSq);
  if (promo) {
    removePiece(piece, from);
    addPiece((side << 3) | promo, to);
  } else {
    movePiece(piece, from, to);
  }
  if (flags & F_CASTLE) {
    if (to > from) movePiece((side << 3) | ROOK, to + 1, to - 1);
    else movePiece((side << 3) | ROOK, to - 2, to + 1);
  }
  if ((piece & 7) === KING) {
    if (side === 0) kingA = to;
    else kingB = to;
  }
  castle &= CASTLE_MASK[from] & CASTLE_MASK[to];
  h1 ^= ZC1[oldCastle] ^ ZC1[castle] ^ ZS1;
  h2 ^= ZC2[oldCastle] ^ ZC2[castle] ^ ZS2;
  epSq = flags & F_DOUBLE ? (from + to) >> 1 : -1;
  stm = side ^ 1;
  const newFile = epFile(epSq, stm);
  if (newFile >= 0) {
    h1 ^= ZE1[newFile];
    h2 ^= ZE2[newFile];
  }
  REP1[repLen] = h1;
  REP2[repLen] = h2;
  repLen++;

  if (attacked(kingOf(side), side ^ 1)) {
    unmake(m);
    return false;
  }
  return true;
}

function unmake(m) {
  repLen--;
  const from = m & 127;
  const to = (m >> 7) & 127;
  const promo = (m >> 14) & 7;
  const flags = m >> 17;
  stm ^= 1;
  const side = stm;
  restoreState();
  const captured = S_CAP[sp];
  B[from] = promo ? (side << 3) | PAWN : B[to];
  if (flags & F_EP) {
    B[to] = 0;
    B[side === 0 ? to + 16 : to - 16] = captured;
  } else {
    B[to] = captured;
  }
  if (flags & F_CASTLE) {
    if (to > from) {
      B[to - 1] = 0;
      B[to + 1] = (side << 3) | ROOK;
    } else {
      B[to + 1] = 0;
      B[to - 2] = (side << 3) | ROOK;
    }
  }
}

function makeNull() {
  saveState(0);
  sp++;
  const oldFile = epFile(epSq, stm);
  if (oldFile >= 0) {
    h1 ^= ZE1[oldFile];
    h2 ^= ZE2[oldFile];
  }
  h1 ^= ZS1;
  h2 ^= ZS2;
  epSq = -1;
  half = 0; // a null move breaks any repetition chain
  stm ^= 1;
  REP1[repLen] = h1;
  REP2[repLen] = h2;
  repLen++;
}

function unmakeNull() {
  repLen--;
  stm ^= 1;
  restoreState();
}

function isRepetition() {
  const lowest = Math.max(0, repLen - 1 - half);
  for (let i = repLen - 3; i >= lowest; i -= 2) {
    if (REP1[i] === h1 && REP2[i] === h2) return true;
  }
  return false;
}

// ----------------------------------------------------------- loading boards

function computeHash() {
  let a = 0;
  let b = 0;
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sq = r * 16 + f;
      const p = B[sq];
      if (p) {
        a ^= Z1[p * 128 + sq];
        b ^= Z2[p * 128 + sq];
      }
    }
  }
  a ^= ZC1[castle];
  b ^= ZC2[castle];
  if (stm === 1) {
    a ^= ZS1;
    b ^= ZS2;
  }
  const file = epFile(epSq, stm);
  if (file >= 0) {
    a ^= ZE1[file];
    b ^= ZE2[file];
  }
  h1 = a;
  h2 = b;
}

// Sets the board from a rules.js position.
function load(position) {
  B.fill(0);
  for (let sq = 0; sq < 64; sq++) {
    const letter = position.board[sq];
    if (letter) B[(sq >> 3) * 16 + (sq & 7)] = CODE[letter];
  }
  stm = position.turn === "w" ? 0 : 1;
  castle = 0;
  const rights = position.castling === "-" ? "" : position.castling;
  if (rights.includes("K")) castle |= 1;
  if (rights.includes("Q")) castle |= 2;
  if (rights.includes("k")) castle |= 4;
  if (rights.includes("q")) castle |= 8;
  epSq = position.ep >= 0 ? (position.ep >> 3) * 16 + (position.ep & 7) : -1;
  half = position.half;
  mg = 0;
  eg = 0;
  phase = 0;
  npmW = 0;
  npmB = 0;
  kingA = 0;
  kingB = 0;
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sq = r * 16 + f;
      const p = B[sq];
      if (!p) continue;
      mg += VAL_MG[p * 128 + sq];
      eg += VAL_EG[p * 128 + sq];
      const t = p & 7;
      phase += PHASE_W[t];
      if (t > PAWN && t < KING) {
        if (p < 8) npmW++;
        else npmB++;
      }
      if (p === 6) kingA = sq;
      if (p === 14) kingB = sq;
    }
  }
  sp = 0;
  repLen = 0;
  computeHash();
}

// Hash of a rules.js positionKey string, so past positions of the game can be
// recognised inside the search.
function hashFromKey(key) {
  const [placementText, turn, rights, ep] = key.split(" ");
  let a = 0;
  let b = 0;
  const rows = placementText.split("/");
  for (let r = 0; r < 8; r++) {
    let f = 0;
    for (const ch of rows[r]) {
      if (ch >= "1" && ch <= "8") f += Number(ch);
      else {
        const p = CODE[ch];
        const sq = r * 16 + f;
        a ^= Z1[p * 128 + sq];
        b ^= Z2[p * 128 + sq];
        f++;
      }
    }
  }
  let bits = 0;
  if (rights.includes("K")) bits |= 1;
  if (rights.includes("Q")) bits |= 2;
  if (rights.includes("k")) bits |= 4;
  if (rights.includes("q")) bits |= 8;
  a ^= ZC1[bits];
  b ^= ZC2[bits];
  if (turn === "b") {
    a ^= ZS1;
    b ^= ZS2;
  }
  if (ep && ep !== "-") {
    const file = ep.charCodeAt(0) - 97;
    a ^= ZE1[file];
    b ^= ZE2[file];
  }
  return [a, b];
}

// ----------------------------------------------------------- move generator

const MV = new Int32Array(MAXPLY * 256);
const SC = new Int32Array(MAXPLY * 256);

// Writes pseudo-legal moves for the side to move into MV for this ply and
// returns how many. With capsOnly it writes only captures and queen promotions
// (what the quiet search needs).
function genMoves(ply, capsOnly) {
  const base = ply * 256;
  let n = base;
  const side = stm;
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sq = r * 16 + f;
      const p = B[sq];
      if (p === 0 || p >> 3 !== side) continue;
      const t = p & 7;
      if (t === PAWN) {
        const dir = side === 0 ? -16 : 16;
        const startRow = side === 0 ? 6 : 1;
        const promoRow = side === 0 ? 0 : 7;
        const one = sq + dir;
        if (B[one] === 0) {
          if (one >> 4 === promoRow) {
            MV[n++] = mk(sq, one, QUEEN, 0);
            if (!capsOnly) {
              MV[n++] = mk(sq, one, ROOK, 0);
              MV[n++] = mk(sq, one, BISHOP, 0);
              MV[n++] = mk(sq, one, KNIGHT, 0);
            }
          } else if (!capsOnly) {
            MV[n++] = mk(sq, one, 0, 0);
            if (r === startRow && B[one + dir] === 0) MV[n++] = mk(sq, one + dir, 0, F_DOUBLE);
          }
        }
        for (let d = -1; d <= 1; d += 2) {
          const to = one + d;
          if (to & 0x88) continue;
          const c = B[to];
          if (c !== 0) {
            if (c >> 3 === side) continue;
            if (to >> 4 === promoRow) {
              MV[n++] = mk(sq, to, QUEEN, F_CAPTURE);
              if (!capsOnly) {
                MV[n++] = mk(sq, to, ROOK, F_CAPTURE);
                MV[n++] = mk(sq, to, BISHOP, F_CAPTURE);
                MV[n++] = mk(sq, to, KNIGHT, F_CAPTURE);
              }
            } else MV[n++] = mk(sq, to, 0, F_CAPTURE);
          } else if (to === epSq) {
            MV[n++] = mk(sq, to, 0, F_CAPTURE | F_EP);
          }
        }
      } else if (t === KNIGHT || t === KING) {
        const offsets = t === KNIGHT ? KNIGHT_OFFSETS : KING_OFFSETS;
        for (let i = 0; i < 8; i++) {
          const to = sq + offsets[i];
          if (to & 0x88) continue;
          const c = B[to];
          if (c === 0) {
            if (!capsOnly) MV[n++] = mk(sq, to, 0, 0);
          } else if (c >> 3 !== side) MV[n++] = mk(sq, to, 0, F_CAPTURE);
        }
      } else {
        const diag = t !== ROOK;
        const straight = t !== BISHOP;
        for (let pass = 0; pass < 2; pass++) {
          if (pass === 0 ? !diag : !straight) continue;
          const dirs = pass === 0 ? DIAGONALS : STRAIGHTS;
          for (let i = 0; i < 4; i++) {
            const d = dirs[i];
            let to = sq + d;
            while (!(to & 0x88)) {
              const c = B[to];
              if (c === 0) {
                if (!capsOnly) MV[n++] = mk(sq, to, 0, 0);
              } else {
                if (c >> 3 !== side) MV[n++] = mk(sq, to, 0, F_CAPTURE);
                break;
              }
              to += d;
            }
          }
        }
      }
    }
  }
  if (!capsOnly && castle) {
    if (side === 0) {
      if (
        castle & 1 && B[116] === 6 && B[117] === 0 && B[118] === 0 && B[119] === 4 &&
        !attacked(116, 1) && !attacked(117, 1)
      ) MV[n++] = mk(116, 118, 0, F_CASTLE);
      if (
        castle & 2 && B[116] === 6 && B[115] === 0 && B[114] === 0 && B[113] === 0 && B[112] === 4 &&
        !attacked(116, 1) && !attacked(115, 1)
      ) MV[n++] = mk(116, 114, 0, F_CASTLE);
    } else {
      if (
        castle & 4 && B[4] === 14 && B[5] === 0 && B[6] === 0 && B[7] === 12 &&
        !attacked(4, 0) && !attacked(5, 0)
      ) MV[n++] = mk(4, 6, 0, F_CASTLE);
      if (
        castle & 8 && B[4] === 14 && B[3] === 0 && B[2] === 0 && B[1] === 0 && B[0] === 12 &&
        !attacked(4, 0) && !attacked(3, 0)
      ) MV[n++] = mk(4, 2, 0, F_CASTLE);
    }
  }
  return n - base;
}

// ---------------------------------------------------------- move ordering

const ORDER_VALUE = [0, 1, 3, 3, 5, 9, 20];
const KILLERS = new Int32Array(MAXPLY * 2);
const HISTORY = new Int32Array(2 * 128 * 128);

function scoreMoves(ply, n, ttMove) {
  const base = ply * 256;
  const k1 = KILLERS[ply * 2];
  const k2 = KILLERS[ply * 2 + 1];
  const side = stm;
  for (let i = 0; i < n; i++) {
    const m = MV[base + i];
    let s;
    if (m === ttMove) s = 2000000;
    else {
      const flags = m >> 17;
      const from = m & 127;
      const to = (m >> 7) & 127;
      const promo = (m >> 14) & 7;
      if (flags & F_CAPTURE) {
        const victim = flags & F_EP ? PAWN : B[to] & 7;
        const attacker = B[from] & 7;
        s =
          (ORDER_VALUE[victim] >= ORDER_VALUE[attacker] ? 1000000 : 400000) +
          ORDER_VALUE[victim] * 16 - ORDER_VALUE[attacker];
        if (promo === QUEEN) s += 100000;
      } else if (promo) {
        s = promo === QUEEN ? 1090000 : 300000;
      } else if (m === k1) s = 900000;
      else if (m === k2) s = 800000;
      else s = HISTORY[(side << 14) | (from << 7) | to];
    }
    SC[base + i] = s;
  }
}

function pickMove(base, i, n) {
  let best = i;
  let bestScore = SC[base + i];
  for (let j = i + 1; j < n; j++) {
    if (SC[base + j] > bestScore) {
      bestScore = SC[base + j];
      best = j;
    }
  }
  const m = MV[base + best];
  if (best !== i) {
    MV[base + best] = MV[base + i];
    SC[base + best] = SC[base + i];
    MV[base + i] = m;
    SC[base + i] = bestScore;
  }
  return m;
}

// -------------------------------------------------------------- evaluation

const PASS_MG = [0, 3, 7, 14, 27, 50];
const PASS_EG = [0, 8, 18, 36, 64, 105];
const BASE_VALUE = [0, 100, 320, 330, 500, 900, 0];
const DANGER_W = [0, 0, 2, 2, 3, 5, 0];

const wPawns = new Int8Array(10);
const bPawns = new Int8Array(10);
const wRear = new Int8Array(10);
const bFront = new Int8Array(10);
const listSq = new Int32Array(40);

function evaluate() {
  let mgS = mg;
  let egS = eg;
  wPawns.fill(0);
  bPawns.fill(0);
  wRear.fill(-1);
  bFront.fill(8);
  let count = 0;
  let pawnTotal = 0;
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sq = r * 16 + f;
      const p = B[sq];
      if (p === 0) continue;
      const t = p & 7;
      if (t === KING) continue;
      if (t === PAWN) {
        pawnTotal++;
        if (p < 8) {
          wPawns[f + 1]++;
          if (r > wRear[f + 1]) wRear[f + 1] = r;
        } else {
          bPawns[f + 1]++;
          if (r < bFront[f + 1]) bFront[f + 1] = r;
        }
      }
      listSq[count++] = sq;
    }
  }

  let wBishops = 0;
  let bBishops = 0;
  let wPieceMat = 0;
  let bPieceMat = 0;
  let wDanger = 0; // pressure on the white king from black pieces
  let bDanger = 0;
  const wk = kingA;
  const bk = kingB;
  const wkr = wk >> 4;
  const wkf = wk & 7;
  const bkr = bk >> 4;
  const bkf = bk & 7;

  for (let i = 0; i < count; i++) {
    const sq = listSq[i];
    const p = B[sq];
    const t = p & 7;
    const r = sq >> 4;
    const f = sq & 7;
    const fi = f + 1;
    if (p < 8) {
      if (t === PAWN) {
        if (wPawns[fi] > 1) {
          mgS -= 5;
          egS -= 9;
        }
        if (wPawns[f] === 0 && wPawns[f + 2] === 0) {
          mgS -= 10;
          egS -= 14;
        }
        if (bFront[f] >= r && bFront[fi] >= r && bFront[f + 2] >= r) {
          const adv = 6 - r;
          mgS += PASS_MG[adv];
          egS += PASS_EG[adv];
        }
        continue;
      }
      wPieceMat += BASE_VALUE[t];
      if (t === BISHOP) wBishops++;
    } else {
      if (t === PAWN) {
        if (bPawns[fi] > 1) {
          mgS += 5;
          egS += 9;
        }
        if (bPawns[f] === 0 && bPawns[f + 2] === 0) {
          mgS += 10;
          egS += 14;
        }
        if (wRear[f] <= r && wRear[fi] <= r && wRear[f + 2] <= r) {
          const adv = r - 1;
          mgS -= PASS_MG[adv];
          egS -= PASS_EG[adv];
        }
        continue;
      }
      bPieceMat += BASE_VALUE[t];
      if (t === BISHOP) bBishops++;
    }

    // Mobility for the pieces, and rook files.
    const white = p < 8;
    let moves = 0;
    if (t === KNIGHT) {
      for (let k = 0; k < 8; k++) {
        const to = sq + KNIGHT_OFFSETS[k];
        if (!(to & 0x88)) {
          const c = B[to];
          if (c === 0 || c >> 3 !== (white ? 0 : 1)) moves++;
        }
      }
      const bonus = (moves - 4) * 4;
      if (white) {
        mgS += bonus;
        egS += bonus;
      } else {
        mgS -= bonus;
        egS -= bonus;
      }
    } else {
      const diag = t !== ROOK;
      const straight = t !== BISHOP;
      for (let pass = 0; pass < 2; pass++) {
        if (pass === 0 ? !diag : !straight) continue;
        const dirs = pass === 0 ? DIAGONALS : STRAIGHTS;
        for (let k = 0; k < 4; k++) {
          const d = dirs[k];
          let to = sq + d;
          while (!(to & 0x88)) {
            const c = B[to];
            if (c === 0) moves++;
            else {
              if (c >> 3 !== (white ? 0 : 1)) moves++;
              break;
            }
            to += d;
          }
        }
      }
      let bm;
      let be;
      if (t === BISHOP) {
        bm = (moves - 6) * 3;
        be = (moves - 6) * 4;
      } else if (t === ROOK) {
        bm = (moves - 7) * 2;
        be = (moves - 7) * 4;
        const own = white ? wPawns[fi] : bPawns[fi];
        const theirs = white ? bPawns[fi] : wPawns[fi];
        if (own === 0) {
          const open = theirs === 0 ? 18 : 9;
          bm += open;
          be += open >> 1;
        }
      } else {
        bm = moves - 13;
        be = (moves - 13) * 2;
      }
      if (white) {
        mgS += bm;
        egS += be;
      } else {
        mgS -= bm;
        egS -= be;
      }
    }

    // How close the piece is to the enemy king.
    const dw = DANGER_W[t];
    if (white) {
      const dist = Math.max(Math.abs(r - bkr), Math.abs(f - bkf));
      if (dist <= 3) bDanger += dw;
    } else {
      const dist = Math.max(Math.abs(r - wkr), Math.abs(f - wkf));
      if (dist <= 3) wDanger += dw;
    }
  }

  if (wBishops >= 2) {
    mgS += 28;
    egS += 45;
  }
  if (bBishops >= 2) {
    mgS -= 28;
    egS -= 45;
  }

  // King safety: pawns in front of a castled king, and enemy pieces nearby.
  if (wkr >= 6) {
    for (let g = Math.max(0, wkf - 1); g <= Math.min(7, wkf + 1); g++) {
      if (B[(wkr - 1) * 16 + g] === 1) mgS += 8;
      else if (B[(wkr - 2) * 16 + g] === 1) mgS += 4;
      else mgS -= 10;
    }
  }
  if (bkr <= 1) {
    for (let g = Math.max(0, bkf - 1); g <= Math.min(7, bkf + 1); g++) {
      if (B[(bkr + 1) * 16 + g] === 9) mgS -= 8;
      else if (B[(bkr + 2) * 16 + g] === 9) mgS -= 4;
      else mgS += 10;
    }
  }
  mgS -= (wDanger * wDanger) >> 1;
  mgS += (bDanger * bDanger) >> 1;

  // A lone king against a clear material lead: push it to the edge and bring
  // the winning king up, otherwise the engine cannot finish the game.
  if (bPieceMat === 0 && wPieceMat >= 500) {
    egS += mopUp(bk, wk);
  } else if (wPieceMat === 0 && bPieceMat >= 500) {
    egS -= mopUp(wk, bk);
  }

  // No pawns and at most one minor piece a side cannot force anything.
  if (pawnTotal === 0 && wPieceMat <= 330 && bPieceMat <= 330) return 0;

  const ph = phase > 24 ? 24 : phase;
  const score = ((mgS * ph + egS * (24 - ph)) / 24) | 0;
  return (stm === 0 ? score : -score) + 8;
}

// Bonus for the strong side when the weak king is bare.
function mopUp(weakKing, strongKing) {
  const wr = weakKing >> 4;
  const wf = weakKing & 7;
  const edge = Math.max(3 - wr, wr - 4) + Math.max(3 - wf, wf - 4);
  const apart = Math.abs(wr - (strongKing >> 4)) + Math.abs(wf - (strongKing & 7));
  return edge * 12 + (14 - apart) * 6;
}

// ----------------------------------------------------------- the search

// Transposition table: what was learned about a position, so it is not worked
// out twice. It is kept between moves of one game at one level.
const TT_KEY = new Int32Array(1 << TT_BITS);
const TT_MOVE = new Int32Array(1 << TT_BITS);
const TT_SCORE = new Int16Array(1 << TT_BITS);
const TT_DEPTH = new Int8Array(1 << TT_BITS);
const TT_FLAG = new Uint8Array(1 << TT_BITS); // 0 empty, 1 exact, 2 lower, 3 upper
const TT_AGE = new Uint8Array(1 << TT_BITS);
let ttAge = 0;

let nodes = 0;
let carelessLook = false; // easy level only: do not follow captures to the end
let stop = false;
let canStop = false;
let deadline = 0;
let startTime = 0;
const QUIETS = new Int32Array(MAXPLY * 64);

function timeUp() {
  if (canStop && performance.now() >= deadline) stop = true;
}

function storeTT(depth, score, flag, move, ply) {
  const idx = h1 & TT_MASK;
  if (
    TT_FLAG[idx] !== 0 &&
    TT_AGE[idx] === ttAge &&
    TT_KEY[idx] !== h2 &&
    TT_DEPTH[idx] > depth
  ) return;
  let s = score;
  if (s > MATE_BOUND) s += ply;
  else if (s < -MATE_BOUND) s -= ply;
  TT_KEY[idx] = h2;
  TT_MOVE[idx] = move;
  TT_SCORE[idx] = s;
  TT_DEPTH[idx] = depth;
  TT_FLAG[idx] = flag;
  TT_AGE[idx] = ttAge;
}

function qsearch(alpha, beta, ply) {
  nodes++;
  if ((nodes & 255) === 0) timeUp();
  if (stop) return 0;
  if (half >= 100) return 0;
  const stand = evaluate();
  if (ply >= MAXPLY - 2 || carelessLook) return stand;
  if (stand >= beta) return stand;
  if (stand > alpha) alpha = stand;
  const base = ply * 256;
  const n = genMoves(ply, true);
  scoreMoves(ply, n, 0);
  let best = stand;
  for (let i = 0; i < n; i++) {
    const m = pickMove(base, i, n);
    const flags = m >> 17;
    const promo = (m >> 14) & 7;
    if (!promo) {
      // Skip captures that cannot lift the score back to alpha.
      const victim = flags & F_EP ? PAWN : B[(m >> 7) & 127] & 7;
      if (stand + BASE_VALUE[victim] + 200 < alpha) continue;
    }
    if (!make(m)) continue;
    const score = -qsearch(-beta, -alpha, ply + 1);
    unmake(m);
    if (stop) return 0;
    if (score > best) {
      best = score;
      if (score > alpha) {
        alpha = score;
        if (alpha >= beta) break;
      }
    }
  }
  return best;
}

function search(depth, alpha, beta, ply, canNull) {
  nodes++;
  if ((nodes & 255) === 0) timeUp();
  if (stop) return 0;
  const pv = beta - alpha > 1;
  if (ply > 0) {
    if (half >= 100) return 0;
    if (isRepetition()) return 0;
    // No mate can be found faster than one already known on this path.
    if (alpha < -MATE + ply) alpha = -MATE + ply;
    if (beta > MATE - ply - 1) beta = MATE - ply - 1;
    if (alpha >= beta) return alpha;
  }
  if (ply >= MAXPLY - 2) return evaluate();
  const side = stm;
  const inChk = attacked(kingOf(side), side ^ 1);
  if (inChk) depth++;
  if (depth <= 0) return qsearch(alpha, beta, ply);

  const idx = h1 & TT_MASK;
  let ttMove = 0;
  if (TT_FLAG[idx] !== 0 && TT_KEY[idx] === h2) {
    ttMove = TT_MOVE[idx];
    if (!pv && TT_DEPTH[idx] >= depth) {
      let s = TT_SCORE[idx];
      if (s > MATE_BOUND) s -= ply;
      else if (s < -MATE_BOUND) s += ply;
      const flag = TT_FLAG[idx];
      if (flag === 1) return s;
      if (flag === 2 && s >= beta) return s;
      if (flag === 3 && s <= alpha) return s;
    }
  }

  const stat = inChk ? -INF : evaluate();
  if (!pv && !inChk && beta > -MATE_BOUND && beta < MATE_BOUND) {
    // Far above beta with little depth left: assume it holds.
    if (depth <= 3 && stat - 110 * depth >= beta) return stat;
    // Pass the move; if still above beta, the real moves will be too.
    if (canNull && depth >= 3 && stat >= beta && (side === 0 ? npmW : npmB) > 0) {
      makeNull();
      const reduction = 2 + (depth >= 7 ? 1 : 0);
      const score = -search(depth - 1 - reduction, -beta, -beta + 1, ply + 1, false);
      unmakeNull();
      if (stop) return 0;
      if (score >= beta) return score > MATE_BOUND ? beta : score;
    }
  }

  const base = ply * 256;
  const n = genMoves(ply, false);
  scoreMoves(ply, n, ttMove);
  const origAlpha = alpha;
  let best = -INF;
  let bestMove = 0;
  let legal = 0;
  let quietCount = 0;

  for (let i = 0; i < n; i++) {
    const m = pickMove(base, i, n);
    const flags = m >> 17;
    const promo = (m >> 14) & 7;
    const quiet = !(flags & F_CAPTURE) && promo === 0;
    if (!make(m)) continue;
    legal++;

    // Quiet moves that cannot reach alpha, at low depth and not giving check.
    if (
      quiet && !pv && !inChk && depth <= 2 && legal > 1 &&
      stat + 130 * depth + 60 <= alpha && alpha > -MATE_BOUND &&
      !attacked(kingOf(stm), stm ^ 1)
    ) {
      unmake(m);
      continue;
    }

    let score;
    if (legal === 1) {
      score = -search(depth - 1, -beta, -alpha, ply + 1, true);
    } else {
      let reduce = 0;
      // Late quiet moves get less depth, except ones that give check, which
      // are exactly the moves forced mates are made of.
      if (depth >= 4 && quiet && !inChk && legal > 4 && !attacked(kingOf(stm), stm ^ 1)) {
        reduce = 1 + (legal > 12 ? 1 : 0) + (depth >= 8 ? 1 : 0);
        if (pv) reduce--;
        if (reduce > depth - 3) reduce = depth - 3;
        if (reduce < 0) reduce = 0;
      }
      score = -search(depth - 1 - reduce, -alpha - 1, -alpha, ply + 1, true);
      if (score > alpha && reduce > 0) {
        score = -search(depth - 1, -alpha - 1, -alpha, ply + 1, true);
      }
      if (score > alpha && score < beta) {
        score = -search(depth - 1, -beta, -alpha, ply + 1, true);
      }
    }
    unmake(m);
    if (stop) return 0;

    if (score > best) {
      best = score;
      bestMove = m;
      if (score > alpha) {
        alpha = score;
        if (alpha >= beta) {
          if (quiet) {
            if (KILLERS[ply * 2] !== m) {
              KILLERS[ply * 2 + 1] = KILLERS[ply * 2];
              KILLERS[ply * 2] = m;
            }
            // Reward the move that worked, nudge down the quiet ones tried before it.
            const bonus = depth * depth;
            const h = (side << 14) | ((m & 127) << 7) | ((m >> 7) & 127);
            HISTORY[h] += bonus;
            if (HISTORY[h] > 600000) HISTORY[h] = 600000;
            for (let k = 0; k < quietCount; k++) {
              const q = QUIETS[ply * 64 + k];
              const hq = (side << 14) | ((q & 127) << 7) | ((q >> 7) & 127);
              HISTORY[hq] -= bonus >> 1;
              if (HISTORY[hq] < 0) HISTORY[hq] = 0;
            }
          }
          break;
        }
      }
    }
    if (quiet && quietCount < 64) QUIETS[ply * 64 + quietCount++] = m;
  }

  if (legal === 0) return inChk ? -MATE + ply : 0;
  const flag = best <= origAlpha ? 3 : best >= beta ? 2 : 1;
  storeTT(depth, best, flag, bestMove, ply);
  return best;
}

// -------------------------------------------------------------- the root

let rootMoves = [];

function collectRootMoves() {
  const list = [];
  const n = genMoves(0, false);
  scoreMoves(0, n, 0);
  for (let i = 0; i < n; i++) {
    const m = pickMove(0, i, n);
    if (make(m)) {
      unmake(m);
      list.push(m);
    }
  }
  rootMoves = list;
}

// One full-depth pass over the root moves. Returns the best move found, even
// if time ran out partway, as long as it was searched to the end.
function rootSearch(depth) {
  let alpha = -INF;
  let bestMove = 0;
  let bestScore = -INF;
  let bestAt = -1;
  for (let i = 0; i < rootMoves.length; i++) {
    const m = rootMoves[i];
    make(m);
    let score;
    if (i === 0) {
      score = -search(depth - 1, -INF, INF, 1, true);
    } else {
      score = -search(depth - 1, -alpha - 1, -alpha, 1, true);
      if (score > alpha && !stop) score = -search(depth - 1, -INF, -alpha, 1, true);
    }
    unmake(m);
    if (stop) break;
    if (score > bestScore) {
      bestScore = score;
      bestMove = m;
      bestAt = i;
      if (score > alpha) alpha = score;
    }
  }
  if (bestAt > 0) {
    rootMoves.splice(bestAt, 1);
    rootMoves.unshift(bestMove);
  }
  return { move: bestMove, score: bestScore };
}

// Deepens one ply at a time until the depth cap, the soft time limit, the hard
// deadline, or a forced mate has been reached.
function iterate(maxDepth, softMs) {
  let move = rootMoves[0];
  let score = 0;
  let reached = 0;
  for (let d = 1; d <= maxDepth; d++) {
    canStop = d > 1;
    const result = rootSearch(d);
    if (result.move) {
      move = result.move;
      score = result.score;
    }
    if (stop) break;
    reached = d;
    if (Math.abs(score) > MATE_BOUND && MATE - Math.abs(score) <= d) break;
    if (performance.now() - startTime > softMs) break;
  }
  canStop = true;
  return { move, score, depth: reached };
}

// True when a queen or rook would step onto a square the enemy attacks.
function hangsHeavyPiece(m) {
  const type = B[m & 127] & 7;
  if (type !== QUEEN && type !== ROOK) return false;
  make(m);
  const hanging = attacked((m >> 7) & 127, stm);
  unmake(m);
  return hanging;
}

// Opening moves a player would not pick on purpose: edge pawn pushes, knights
// to the rim, and early queen or king walks. The search finds them "equal"
// because it cannot see far enough to feel the lost time.
function oddOpeningMove(m) {
  const piece = B[m & 127] & 7;
  const toFile = ((m >> 7) & 127) & 7;
  const fromFile = (m & 127) & 7;
  if (m >> 17 & (F_CAPTURE | F_CASTLE)) return false;
  if (piece === PAWN) return fromFile === 0 || fromFile === 7;
  if (piece === KNIGHT) return toFile === 0 || toFile === 7;
  return piece === QUEEN || piece === KING;
}

function sensibleOpening(near) {
  const kept = near.filter(([m]) => !oddOpeningMove(m));
  return kept.length ? kept : near;
}

// Scores every root move closely enough to tell which ones are within
// `margin` of the best, so the game can vary its choice among near-equals.
function scoreAll(depth, margin) {
  const found = [];
  let best = -INF;
  for (let i = 0; i < rootMoves.length; i++) {
    const m = rootMoves[i];
    // A forced mate is never traded for a slower one, whatever the margin.
    const low = best === -INF ? -INF : best - (best > MATE_BOUND ? 0 : margin) - 1;
    make(m);
    const score = -search(depth - 1, -INF, -low, 1, true);
    unmake(m);
    if (stop) return null;
    if (score > low) {
      found.push([m, score]);
      if (score > best) best = score;
    }
  }
  const floor = best > MATE_BOUND ? best : best - margin;
  return found.filter(([, s]) => s >= floor).sort((a, b) => b[1] - a[1]);
}

// ----------------------------------------------------------- public side

// How long each level may think, in milliseconds. How deep each one looks and
// how far from the best move it may stray are set in chooseMove below.
const LEVELS = {
  easy: { time: 300 },
  medium: { time: 700 },
  hard: { time: 1200 },
};

let lastLevel = "";
// How often easy skips following captures to the end, as a beginner would.
const CARELESS = 0.6;

function clearTable() {
  TT_FLAG.fill(0);
  KILLERS.fill(0);
  HISTORY.fill(0);
}

export function chooseMove(position, options = {}) {
  const level = LEVELS[options.level] ? options.level : "medium";
  const keys = options.keys || [];
  const legal = legalMoves(position);
  if (legal.length === 0) return { move: null, score: 0, depth: 0, nodes: 0 };
  if (legal.length === 1) return { move: legal[0], score: 0, depth: 0, nodes: 0 };

  const rng = makeRandom(((options.seed ?? 1) * 2654435761) ^ (position.full * 40503) ^ legal.length);
  const limit = Math.min(options.timeMs ?? LEVELS[level].time, level === "hard" ? 60000 : LEVELS[level].time * 4);

  load(position);
  // A new game starts with a clean table: its first question has one key when
  // the computer plays White, two when it answers White's first move.
  if (keys.length <= 2 || level !== lastLevel) clearTable();
  lastLevel = level;
  ttAge = (ttAge + 1) & 255;
  KILLERS.fill(0);

  // Past positions of this game, so repeating one is seen as a draw.
  const rootH1 = h1;
  const rootH2 = h2;
  const past = keys.slice(-(REP_SIZE - MAXSP - 8));
  for (let i = 0; i < past.length; i++) {
    const [a, b] = hashFromKey(past[i]);
    if (i === past.length - 1 && a === rootH1 && b === rootH2) break;
    REP1[repLen] = a;
    REP2[repLen] = b;
    repLen++;
  }
  REP1[repLen] = rootH1;
  REP2[repLen] = rootH2;
  repLen++;

  nodes = 0;
  stop = false;
  canStop = false;
  startTime = performance.now();
  deadline = startTime + limit;
  collectRootMoves();

  let pick;
  let report;
  // Variety among near-equal moves is only wanted in the opening, when almost
  // all the pieces are still on the board.
  const earlyGame = position.full <= 6 && position.board.filter(Boolean).length >= 28;

  if (level === "hard") {
    report = iterate(earlyGame ? 4 : 64, limit * 0.5);
    pick = report.move;
    if (earlyGame && !stop) {
      // Early on, choose among moves that are about equally good so games differ.
      const saved = deadline;
      deadline = startTime + limit * 0.6;
      let near = scoreAll(5, 9);
      deadline = saved;
      if (near) near = sensibleOpening(near);
      if (near && near.length) {
        pick = near[Math.floor(rng() * near.length)][0];
        report.score = near[0][1];
        report.depth = 5;
      } else stop = false;
    }
  } else if (level === "medium") {
    report = iterate(3, limit);
    if (!stop) {
      let near = scoreAll(4, position.full <= 10 ? 22 : 5);
      if (near && position.full <= 6) near = sensibleOpening(near);
      if (near && near.length) {
        pick = near[Math.floor(rng() * near.length)][0];
        report.score = near[0][1];
        report.depth = 4;
      }
    }
    if (!pick) pick = report.move;
  } else {
    // Easy looks one or two moves ahead and sometimes takes a lesser move.
    const depth = rng() < 0.7 ? 1 : 2;
    report = iterate(depth - 1 || 1, limit);
    pick = report.move;
    carelessLook = rng() < CARELESS;
    if (!stop) {
      let near = scoreAll(depth, 160);
      if (near && carelessLook) {
        // Careless is allowed to hang a minor piece, never the queen or a rook.
        const safe = near.filter(([m]) => !hangsHeavyPiece(m));
        if (safe.length) near = safe;
      }
      if (near && near.length) {
        report.score = near[0][1];
        report.depth = depth;
        const winning = near[0][1] > MATE_BOUND;
        if (winning || rng() < 0.35) pick = near[0][0];
        else pick = near[Math.floor(rng() * near.length)][0];
      }
    }
  }

  carelessLook = false;
  const from = ((pick & 127) >> 4) * 8 + ((pick & 127) & 7);
  const to64 = (((pick >> 7) & 127) >> 4) * 8 + (((pick >> 7) & 127) & 7);
  const promoCode = (pick >> 14) & 7;
  const promo = promoCode ? "  nbrq"[promoCode] : "";
  let chosen = legal.find((m) => m.from === from && m.to === to64 && m.promotion === promo);
  // Never expected, but the game must always get a legal move back.
  if (!chosen) chosen = legal[0];
  return { move: chosen, score: report.score, depth: report.depth, nodes };
}
