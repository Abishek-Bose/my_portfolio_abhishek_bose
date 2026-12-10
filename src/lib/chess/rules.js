// The rules of chess, written for clarity first. Speed lives in search.js,
// which keeps its own faster board; this file is what the screen and the
// tests trust, so it favours simple code that is easy to check by eye.
//
// Squares are 0..63 with 0 = a8, 7 = h8, 56 = a1, 63 = h1. A square's row is
// sq >> 3 (0 is the eighth rank) and its column is sq & 7 (0 is the a file).
// A position is plain data and is never changed in place.

export const START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const FILES = "abcdefgh";

export function squareName(square) {
  return FILES[square & 7] + (8 - (square >> 3));
}

// "e4" -> 36, or -1 when the text is not a square.
export function squareFromName(name) {
  if (typeof name !== "string" || !/^[a-h][1-8]$/.test(name)) return -1;
  return (8 - Number(name[1])) * 8 + FILES.indexOf(name[0]);
}

const isWhitePiece = (p) => p !== "" && p === p.toUpperCase();
const sideOf = (p) => (isWhitePiece(p) ? "w" : "b");
const other = (side) => (side === "w" ? "b" : "w");

// ---------------------------------------------------------------- geometry

function targetsFor(steps) {
  return Array.from({ length: 64 }, (_, sq) => {
    const out = [];
    for (const [dr, df] of steps) {
      const r = (sq >> 3) + dr;
      const f = (sq & 7) + df;
      if (r >= 0 && r < 8 && f >= 0 && f < 8) out.push(r * 8 + f);
    }
    return out;
  });
}

function raysFor(directions) {
  return Array.from({ length: 64 }, (_, sq) =>
    directions.map(([dr, df]) => {
      const ray = [];
      let r = (sq >> 3) + dr;
      let f = (sq & 7) + df;
      while (r >= 0 && r < 8 && f >= 0 && f < 8) {
        ray.push(r * 8 + f);
        r += dr;
        f += df;
      }
      return ray;
    })
  );
}

const KNIGHT_TARGETS = targetsFor([
  [-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1],
]);
const KING_TARGETS = targetsFor([
  [-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1],
]);
const STRAIGHT_RAYS = raysFor([[-1, 0], [1, 0], [0, -1], [0, 1]]);
const DIAGONAL_RAYS = raysFor([[-1, -1], [-1, 1], [1, -1], [1, 1]]);

// Is `square` attacked by any piece of the side `by`?
function isAttacked(board, square, by) {
  const white = by === "w";
  const r = square >> 3;
  const f = square & 7;

  // A white pawn attacks toward row 0, so an attacker of this square sits one
  // row further down the board (and the other way round for Black).
  const pawnRow = white ? r + 1 : r - 1;
  if (pawnRow >= 0 && pawnRow < 8) {
    const pawn = white ? "P" : "p";
    if (f > 0 && board[pawnRow * 8 + f - 1] === pawn) return true;
    if (f < 7 && board[pawnRow * 8 + f + 1] === pawn) return true;
  }

  const knight = white ? "N" : "n";
  for (const t of KNIGHT_TARGETS[square]) if (board[t] === knight) return true;

  const king = white ? "K" : "k";
  for (const t of KING_TARGETS[square]) if (board[t] === king) return true;

  const queen = white ? "Q" : "q";
  const rook = white ? "R" : "r";
  for (const ray of STRAIGHT_RAYS[square]) {
    for (const t of ray) {
      const p = board[t];
      if (p === "") continue;
      if (p === rook || p === queen) return true;
      break;
    }
  }
  const bishop = white ? "B" : "b";
  for (const ray of DIAGONAL_RAYS[square]) {
    for (const t of ray) {
      const p = board[t];
      if (p === "") continue;
      if (p === bishop || p === queen) return true;
      break;
    }
  }
  return false;
}

export function kingSquare(position, side) {
  return position.board.indexOf(side === "w" ? "K" : "k");
}

export function inCheck(position) {
  const king = kingSquare(position, position.turn);
  return king >= 0 && isAttacked(position.board, king, other(position.turn));
}

// ------------------------------------------------------------------- FEN

export function parseFen(fen) {
  if (typeof fen !== "string") return null;
  const parts = fen.trim().split(/\s+/);
  if (parts.length < 4 || parts.length > 6) return null;
  const [placement, turn, castlingText, epText] = parts;

  const rows = placement.split("/");
  if (rows.length !== 8) return null;
  const board = [];
  for (const row of rows) {
    let width = 0;
    for (const ch of row) {
      if (ch >= "1" && ch <= "8") {
        width += Number(ch);
        for (let i = 0; i < Number(ch); i++) board.push("");
      } else if ("pnbrqkPNBRQK".includes(ch)) {
        width += 1;
        board.push(ch);
      } else return null;
    }
    if (width !== 8) return null;
  }

  if (turn !== "w" && turn !== "b") return null;

  if (!/^(-|[KQkq]+)$/.test(castlingText)) return null;
  // Keep only rights that the placement can honour, in the usual KQkq order.
  let castling = "";
  const wanted = castlingText === "-" ? "" : castlingText;
  for (const [flag, king, kingAt, rook, rookAt] of [
    ["K", "K", 60, "R", 63],
    ["Q", "K", 60, "R", 56],
    ["k", "k", 4, "r", 7],
    ["q", "k", 4, "r", 0],
  ]) {
    if (wanted.includes(flag) && board[kingAt] === king && board[rookAt] === rook) {
      castling += flag;
    }
  }
  if (castling === "") castling = "-";

  let ep = -1;
  if (epText !== "-") {
    const sq = squareFromName(epText);
    if (sq < 0) return null;
    // Only a real double step counts: the square must be on the right rank,
    // empty, with the pushed pawn in front of it and the start square empty.
    const row = sq >> 3;
    if (turn === "w" && row === 2 && board[sq] === "" && board[sq - 8] === "" && board[sq + 8] === "p") ep = sq;
    if (turn === "b" && row === 5 && board[sq] === "" && board[sq + 8] === "" && board[sq - 8] === "P") ep = sq;
  }

  let half = 0;
  let full = 1;
  if (parts.length >= 5) {
    if (!/^\d+$/.test(parts[4])) return null;
    half = Number(parts[4]);
  }
  if (parts.length === 6) {
    if (!/^\d+$/.test(parts[5]) || Number(parts[5]) < 1) return null;
    full = Number(parts[5]);
  }

  // One king each, sane pawns, and the side that just moved is not in check.
  let whiteKings = 0;
  let blackKings = 0;
  let whitePawns = 0;
  let blackPawns = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p === "K") whiteKings++;
    else if (p === "k") blackKings++;
    else if (p === "P") {
      whitePawns++;
      if (sq < 8 || sq >= 56) return null;
    } else if (p === "p") {
      blackPawns++;
      if (sq < 8 || sq >= 56) return null;
    }
  }
  if (whiteKings !== 1 || blackKings !== 1) return null;
  if (whitePawns > 8 || blackPawns > 8) return null;

  const position = { board, turn, castling, ep, half, full };
  const justMoved = other(turn);
  if (isAttacked(board, kingSquare(position, justMoved), turn)) return null;
  return position;
}

export function toFen(position) {
  const rows = [];
  for (let r = 0; r < 8; r++) {
    let text = "";
    let gap = 0;
    for (let f = 0; f < 8; f++) {
      const p = position.board[r * 8 + f];
      if (p === "") gap++;
      else {
        if (gap) text += gap;
        gap = 0;
        text += p;
      }
    }
    if (gap) text += gap;
    rows.push(text);
  }
  const ep = position.ep >= 0 ? squareName(position.ep) : "-";
  return `${rows.join("/")} ${position.turn} ${position.castling || "-"} ${ep} ${position.half} ${position.full}`;
}

// ----------------------------------------------------------- move making

function makeMove(from, to, piece, captured, promotion, castle, ep) {
  return { from, to, piece, captured, promotion, castle, ep };
}

// Fill in everything a move implies from the board it is played on, so play()
// does not have to trust the flags it is handed.
function describe(position, move) {
  const { board } = position;
  const piece = board[move.from];
  const type = piece.toLowerCase();
  const white = isWhitePiece(piece);
  let captured = board[move.to];
  let castle = "";
  let ep = false;
  if (type === "k" && Math.abs((move.to & 7) - (move.from & 7)) === 2) {
    castle = (move.to & 7) === 6 ? "k" : "q";
  }
  if (type === "p" && captured === "" && (move.to & 7) !== (move.from & 7)) {
    ep = true;
    captured = white ? "p" : "P";
  }
  return makeMove(move.from, move.to, piece, captured, move.promotion || "", castle, ep);
}

// The board after a described move. Used both to play and to test legality.
function boardAfter(board, m) {
  const next = board.slice();
  const white = isWhitePiece(m.piece);
  next[m.to] = m.promotion ? (white ? m.promotion.toUpperCase() : m.promotion) : m.piece;
  next[m.from] = "";
  if (m.ep) next[(m.from >> 3) * 8 + (m.to & 7)] = "";
  if (m.castle === "k") {
    next[m.from + 1] = next[m.from + 3];
    next[m.from + 3] = "";
  } else if (m.castle === "q") {
    next[m.from - 1] = next[m.from - 4];
    next[m.from - 4] = "";
  }
  return next;
}

export function play(position, move) {
  const m = describe(position, move);
  const board = boardAfter(position.board, m);
  const type = m.piece.toLowerCase();

  let lost = "";
  if (type === "k") lost = isWhitePiece(m.piece) ? "KQ" : "kq";
  const rookHome = { 63: "K", 56: "Q", 7: "k", 0: "q" };
  if (rookHome[m.from]) lost += rookHome[m.from];
  if (rookHome[m.to]) lost += rookHome[m.to];
  let castling = "";
  if (position.castling !== "-") {
    for (const flag of position.castling) if (!lost.includes(flag)) castling += flag;
  }
  if (castling === "") castling = "-";

  return {
    board,
    turn: other(position.turn),
    castling,
    ep: type === "p" && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : -1,
    half: type === "p" || m.captured !== "" ? 0 : position.half + 1,
    full: position.turn === "b" ? position.full + 1 : position.full,
  };
}

// ------------------------------------------------------- move generation

function pseudoMoves(position) {
  const { board, turn, ep, castling } = position;
  const white = turn === "w";
  const moves = [];

  for (let sq = 0; sq < 64; sq++) {
    const piece = board[sq];
    if (piece === "" || isWhitePiece(piece) !== white) continue;
    const type = piece.toLowerCase();

    if (type === "p") {
      const step = white ? -8 : 8;
      const lastRow = white ? 0 : 7;
      const startRow = white ? 6 : 1;
      const row = sq >> 3;
      const file = sq & 7;
      const addPawnMove = (to, captured, isEp) => {
        if (to >> 3 === lastRow) {
          for (const promo of ["q", "r", "b", "n"]) {
            moves.push(makeMove(sq, to, piece, captured, promo, "", false));
          }
        } else moves.push(makeMove(sq, to, piece, captured, "", "", isEp));
      };
      const one = sq + step;
      if (board[one] === "") {
        addPawnMove(one, "", false);
        if (row === startRow && board[one + step] === "") {
          moves.push(makeMove(sq, one + step, piece, "", "", "", false));
        }
      }
      for (const df of [-1, 1]) {
        if (file + df < 0 || file + df > 7) continue;
        const to = one + df;
        const target = board[to];
        if (target !== "" && isWhitePiece(target) !== white) addPawnMove(to, target, false);
        else if (target === "" && to === ep) addPawnMove(to, white ? "p" : "P", true);
      }
    } else if (type === "n" || type === "k") {
      const list = type === "n" ? KNIGHT_TARGETS[sq] : KING_TARGETS[sq];
      for (const to of list) {
        const target = board[to];
        if (target === "" || isWhitePiece(target) !== white) {
          moves.push(makeMove(sq, to, piece, target, "", "", false));
        }
      }
    } else {
      const rays = [];
      if (type !== "b") rays.push(...STRAIGHT_RAYS[sq]);
      if (type !== "r") rays.push(...DIAGONAL_RAYS[sq]);
      for (const ray of rays) {
        for (const to of ray) {
          const target = board[to];
          if (target === "") moves.push(makeMove(sq, to, piece, "", "", "", false));
          else {
            if (isWhitePiece(target) !== white) moves.push(makeMove(sq, to, piece, target, "", "", false));
            break;
          }
        }
      }
    }
  }

  // Castling: the right is still held, the squares between are empty, and the
  // king neither starts in check nor crosses or lands on an attacked square.
  const enemy = other(turn);
  const home = white ? 60 : 4;
  if (board[home] === (white ? "K" : "k") && castling !== "-") {
    const kingSide = white ? "K" : "k";
    const queenSide = white ? "Q" : "q";
    const rook = white ? "R" : "r";
    const safe = (...squares) => squares.every((s) => !isAttacked(board, s, enemy));
    if (
      castling.includes(kingSide) &&
      board[home + 3] === rook &&
      board[home + 1] === "" &&
      board[home + 2] === "" &&
      safe(home, home + 1, home + 2)
    ) {
      moves.push(makeMove(home, home + 2, board[home], "", "", "k", false));
    }
    if (
      castling.includes(queenSide) &&
      board[home - 4] === rook &&
      board[home - 1] === "" &&
      board[home - 2] === "" &&
      board[home - 3] === "" &&
      safe(home, home - 1, home - 2)
    ) {
      moves.push(makeMove(home, home - 2, board[home], "", "", "q", false));
    }
  }
  return moves;
}

export function legalMoves(position) {
  const mover = position.turn;
  const enemy = other(mover);
  const king = mover === "w" ? "K" : "k";
  return pseudoMoves(position).filter((m) => {
    const board = boardAfter(position.board, m);
    return !isAttacked(board, board.indexOf(king), enemy);
  });
}

// ------------------------------------------------------------- keys, end

// Two positions are the same for repetition when the pieces, the side to move,
// the castling rights and the en passant chance (only if it can really be
// taken) are the same. The move counters are left out on purpose.
export function positionKey(position) {
  let ep = "-";
  if (position.ep >= 0 && legalMoves(position).some((m) => m.ep)) {
    ep = squareName(position.ep);
  }
  return `${toFen(position).split(" ").slice(0, 3).join(" ")} ${ep}`;
}

// Neither side could ever give mate: bare kings, one minor piece, or only
// bishops that all stand on the same colour of square.
function insufficientMaterial(board) {
  const rest = [];
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p !== "" && p.toLowerCase() !== "k") rest.push([p.toLowerCase(), sq]);
  }
  if (rest.length === 0) return true;
  if (rest.length === 1) return rest[0][0] === "n" || rest[0][0] === "b";
  if (rest.every(([type]) => type === "b")) {
    const colour = ((rest[0][1] >> 3) + (rest[0][1] & 7)) & 1;
    return rest.every(([, sq]) => (((sq >> 3) + (sq & 7)) & 1) === colour);
  }
  return false;
}

export function status(position, keys = []) {
  if (legalMoves(position).length === 0) {
    if (inCheck(position)) {
      return { over: true, reason: "checkmate", winner: other(position.turn) };
    }
    return { over: true, reason: "stalemate", winner: "" };
  }
  if (insufficientMaterial(position.board)) {
    return { over: true, reason: "material", winner: "" };
  }
  const key = positionKey(position);
  let seen = 0;
  for (const k of keys) if (k === key) seen++;
  if (seen >= 3) return { over: true, reason: "repetition", winner: "" };
  if (position.half >= 100) return { over: true, reason: "fifty", winner: "" };
  return { over: false, reason: "", winner: "" };
}

// -------------------------------------------------------------- notation

export function san(position, move) {
  const m = describe(position, move);
  const type = m.piece.toLowerCase();
  let text;
  if (m.castle) {
    text = m.castle === "k" ? "O-O" : "O-O-O";
  } else if (type === "p") {
    text = m.captured !== "" ? FILES[m.from & 7] + "x" : "";
    text += squareName(m.to);
    if (m.promotion) text += "=" + m.promotion.toUpperCase();
  } else {
    text = type.toUpperCase();
    const rivals = legalMoves(position).filter(
      (o) => o.piece === m.piece && o.to === m.to && o.from !== m.from
    );
    if (rivals.length) {
      const sameFile = rivals.some((o) => (o.from & 7) === (m.from & 7));
      const sameRow = rivals.some((o) => o.from >> 3 === m.from >> 3);
      if (!sameFile) text += FILES[m.from & 7];
      else if (!sameRow) text += 8 - (m.from >> 3);
      else text += squareName(m.from);
    }
    if (m.captured !== "") text += "x";
    text += squareName(m.to);
  }
  const after = play(position, m);
  if (inCheck(after)) text += legalMoves(after).length === 0 ? "#" : "+";
  return text;
}
