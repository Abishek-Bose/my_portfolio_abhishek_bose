"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import {
  START_FEN,
  parseFen,
  toFen,
  legalMoves,
  play,
  inCheck,
  kingSquare,
  san,
  positionKey,
  status,
  squareName,
} from "@/lib/chess/rules.js";
import { Piece, PieceSprite, PIECE_NAMES } from "./ChessPieces";
import {
  sChessMove,
  sChessCapture,
  sChessCheck,
  sChessCastle,
  sChessPromote,
  sChessEnd,
} from "@/lib/sound";
import { useCursorHover } from "@/lib/CursorContext";
import { useMediaQuery } from "@/lib/useMediaQuery";

// ---------------------------------------------------------------- constants

const STORE_KEY = "chess-game";
const STORE_VERSION = 1;
const MAX_SAVED_PLIES = 1000;

// A reply that comes in at once feels like a glitch, so the computer always
// takes at least this long.
const MIN_REPLY_MS = 400;

const LEVELS = [
  ["easy", "EASY"],
  ["medium", "MEDIUM"],
  ["hard", "HARD"],
  ["two", "TWO PLAYERS"],
];
const SIDES = [
  ["w", "WHITE"],
  ["b", "BLACK"],
  ["random", "RANDOM"],
];
const DEFAULT_SETTINGS = { opponent: "medium", side: "w" };

const PIECE_VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const SIDE_NAME = { w: "White", b: "Black" };

// Board colours come from the site's greens, kept dark so the pieces, dots and
// the last move are what stands out.
const SQUARE_LIGHT = "#2a382f";
const SQUARE_DARK = "#17201b";
const TINT_LAST = "rgba(155, 212, 25, 0.30)";
const TINT_SELECTED = "rgba(155, 212, 25, 0.52)";
const TINT_CHECK = "rgba(255, 107, 107, 0.45)";
const MARK = "rgba(87, 193, 34, 0.8)";

const DRAG_START_PX = 6;
const DRAG_START_PX_TOUCH = 9;
const RETURN_MS = 140;
// A finger hides the square it is on, so there the dragged piece is drawn bigger
// and stands on the fingertip. It still lands on the square under the finger.
const TOUCH_PIECE = 1.6;
// How long the last position stays in plain view before the result covers it.
const END_PAUSE_MS = 900;

// The slide of a piece that has just moved: it starts where it came from (the
// distance is set per piece in --dx and --dy) and settles on its square.
const CSS = `
@keyframes chess-slide {
  from { transform: translate(var(--dx), var(--dy)); }
  to { transform: none; }
}
.chess-slide { animation: chess-slide 150ms ease-out both; }
`;

// ------------------------------------------------------------ small helpers

const last = (list) => list[list.length - 1];
const isWhitePiece = (p) => p !== "" && p === p.toUpperCase();
const sideOfPiece = (p) => (isWhitePiece(p) ? "w" : "b");
const otherSide = (s) => (s === "w" ? "b" : "w");
const rollSide = () => (Math.random() < 0.5 ? "w" : "b");
// The board is shown either way up; the same function maps both directions.
const mirror = (index, flipped) => (flipped ? 63 - index : index);

const isHumanTurn = (state) =>
  state.level === "two" || last(state.positions).turn === state.humanSide;

// ----------------------------------------------------------------- the game

// Which colour the player gets: the one chosen, or the roll if it is random.
// With two players the colour does not matter, so it is always white.
function resolveSide(settings, roll) {
  if (settings.opponent === "two") return "w";
  return settings.side === "random" ? roll : settings.side;
}

function makeGame(settings, humanSide) {
  const start = parseFen(START_FEN);
  return {
    settings,
    level: settings.opponent,
    humanSide,
    gameSide: settings.side,
    positions: [start],
    legal: legalMoves(start),
    moves: [],
    sans: [],
    keys: [positionKey(start)],
    result: null, // { reason, winner } once the game is over
    selected: -1,
    promo: null, // { from, to } while a pawn waits for its new piece
    anim: null, // the last move, for the slide
    viewing: false, // looking at the final board without the overlay
    flipped: settings.opponent !== "two" && humanSide === "b",
    note: "", // said to screen readers when the last thing done was not a move
    // Counts every change of position, and never starts again. A computer reply
    // is only taken if it was asked for the position that is still on the board.
    req: 0,
  };
}

// Plays one move onto the game. The reducer's only way to change a position.
function stepMove(state, move, animate) {
  const pos = last(state.positions);
  const text = san(pos, move);
  const next = play(pos, move);
  const keys = [...state.keys, positionKey(next)];
  const st = status(next, keys);
  return {
    ...state,
    positions: [...state.positions, next],
    legal: st.over ? [] : legalMoves(next),
    moves: [...state.moves, move],
    sans: [...state.sans, text],
    keys,
    result: st.over ? { reason: st.reason, winner: st.winner } : null,
    selected: -1,
    promo: null,
    anim: animate ? { ply: state.moves.length + 1, move } : null,
    viewing: false,
    note: "",
    req: state.req + 1,
  };
}

// Where undo would go back to, or -1 when there is nothing to take back. Against
// the computer it takes back the player's move and the reply together.
function undoTarget(state) {
  const plies = state.moves.length;
  if (state.level === "two") return plies - 1;
  const mine = last(state.positions).turn === state.humanSide;
  const target = mine ? plies - 2 : plies - 1;
  const earliest = state.humanSide === "w" ? 0 : 1;
  return target < earliest ? -1 : target;
}

function reducer(state, a) {
  switch (a.type) {
    case "new":
      return {
        ...makeGame(state.settings, resolveSide(state.settings, a.roll)),
        note: "New game.",
        req: state.req + 1,
      };

    case "setting": {
      const settings = { ...state.settings, [a.key]: a.value };
      const switchesLevel =
        a.key === "opponent" && a.value !== "two" && state.level !== "two";
      // Easy, medium and hard can be swapped under a running game.
      if (switchesLevel) return { ...state, settings, level: a.value };
      // Nothing played yet, so changing the setup costs nothing.
      if (state.moves.length === 0 && !state.result) {
        return { ...makeGame(settings, resolveSide(settings, a.roll)), req: state.req + 1 };
      }
      // Otherwise it waits for the next game.
      return { ...state, settings };
    }

    case "select": {
      if (state.result || state.promo || !isHumanTurn(state)) return state;
      const pos = last(state.positions);
      const piece = pos.board[a.sq];
      const own = piece !== "" && sideOfPiece(piece) === pos.turn;
      if (state.selected !== -1 && state.selected !== a.sq) {
        const options = state.legal.filter(
          (m) => m.from === state.selected && m.to === a.sq
        );
        if (options.length) {
          if (options.some((m) => m.promotion)) {
            return { ...state, promo: { from: state.selected, to: a.sq } };
          }
          return stepMove(state, options[0], true);
        }
      }
      if (own) return { ...state, selected: state.selected === a.sq ? -1 : a.sq };
      return state.selected === -1 ? state : { ...state, selected: -1 };
    }

    // A piece dropped after a drag. The animation is skipped: the piece is
    // already where it was put down.
    case "drop": {
      if (state.result || state.promo || !isHumanTurn(state)) return state;
      const options = state.legal.filter((m) => m.from === a.from && m.to === a.to);
      if (!options.length) return state;
      if (options.some((m) => m.promotion)) {
        return { ...state, selected: a.from, promo: { from: a.from, to: a.to } };
      }
      return stepMove(state, options[0], false);
    }

    case "promote": {
      if (!state.promo) return state;
      const move = state.legal.find(
        (m) =>
          m.from === state.promo.from &&
          m.to === state.promo.to &&
          m.promotion === a.piece
      );
      return move ? stepMove(state, move, true) : state;
    }

    // Escape: put down a piece, or turn down the promotion choice.
    case "clear":
      if (state.promo) return { ...state, promo: null };
      return state.selected === -1 ? state : { ...state, selected: -1 };

    case "engine": {
      if (a.id !== state.req || state.result || isHumanTurn(state)) return state;
      const move = state.legal.find(
        (m) =>
          m.from === a.move.from &&
          m.to === a.move.to &&
          (m.promotion || "") === (a.move.promotion || "")
      );
      return move ? stepMove(state, move, true) : state;
    }

    case "undo": {
      if (state.result && state.result.reason === "resign") {
        return {
          ...state,
          result: null,
          viewing: false,
          note: "Resignation taken back.",
          req: state.req + 1,
        };
      }
      const target = undoTarget(state);
      if (target < 0) return state;
      const positions = state.positions.slice(0, target + 1);
      return {
        ...state,
        positions,
        legal: legalMoves(last(positions)),
        moves: state.moves.slice(0, target),
        sans: state.sans.slice(0, target),
        keys: state.keys.slice(0, target + 1),
        result: null,
        selected: -1,
        promo: null,
        anim: null,
        viewing: false,
        note: "Move taken back.",
        req: state.req + 1,
      };
    }

    // Turning the board reorders its squares, which would play the last slide
    // again, so that is dropped.
    case "flip":
      return { ...state, flipped: !state.flipped, anim: null };

    case "resign": {
      if (state.result) return state;
      const loser =
        state.level === "two" ? last(state.positions).turn : state.humanSide;
      return {
        ...state,
        result: { reason: "resign", winner: otherSide(loser) },
        selected: -1,
        promo: null,
        viewing: false,
        note: "",
        req: state.req + 1,
      };
    }

    case "view":
      return { ...state, viewing: true };

    default:
      return state;
  }
}

// ------------------------------------------------------------------- saving

function saveGame(state) {
  try {
    const resigned =
      state.result && state.result.reason === "resign"
        ? otherSide(state.result.winner)
        : "";
    localStorage.setItem(
      STORE_KEY,
      JSON.stringify({
        v: STORE_VERSION,
        settings: state.settings,
        level: state.level,
        humanSide: state.humanSide,
        gameSide: state.gameSide,
        flipped: state.flipped,
        moves: state.moves.map((m) => [m.from, m.to, m.promotion || ""]),
        resigned,
      })
    );
  } catch {
    // Private mode or a full store: the game just does not survive a reload.
  }
}

// The saved game, played again from the start so that every position, key and
// notation is rebuilt by the rules and never trusted from storage. Anything that
// does not add up gives null and the game starts fresh.
function loadGame() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || d.v !== STORE_VERSION) return null;
    const okLevel = (v) => LEVELS.some(([id]) => id === v);
    const okSide = (v) => v === "w" || v === "b";
    if (!d.settings || !okLevel(d.settings.opponent)) return null;
    if (!okLevel(d.level) || !okSide(d.humanSide)) return null;
    if (!okSide(d.settings.side) && d.settings.side !== "random") return null;
    if (!okSide(d.gameSide) && d.gameSide !== "random") return null;
    if (!Array.isArray(d.moves) || d.moves.length > MAX_SAVED_PLIES) return null;
    const settings = { opponent: d.settings.opponent, side: d.settings.side };
    let state = {
      ...makeGame({ ...settings, opponent: d.level }, d.humanSide),
      settings,
      gameSide: d.gameSide,
    };
    for (const entry of d.moves) {
      if (!Array.isArray(entry) || state.result) return null;
      const [from, to, promotion] = entry;
      const move = state.legal.find(
        (m) => m.from === from && m.to === to && (m.promotion || "") === promotion
      );
      if (!move) return null;
      state = stepMove(state, move, false);
    }
    state = { ...state, flipped: d.flipped === true };
    // The legal moves stay, as they do when resigning: UNDO picks the game up
    // again from here.
    if ((d.resigned === "w" || d.resigned === "b") && !state.result) {
      state = { ...state, result: { reason: "resign", winner: otherSide(d.resigned) } };
    }
    return state;
  } catch {
    return null;
  }
}

function initGame() {
  return loadGame() || makeGame(DEFAULT_SETTINGS, "w");
}

// ---------------------------------------------------------------- the engine

// The last resort, when not even the search can be loaded (the connection went
// away): an even or better capture if there is one, otherwise any legal move.
// Poor chess, but the game goes on.
function plainMove(position) {
  const worth = (p) => PIECE_VALUE[p.toLowerCase()] || 0;
  const moves = legalMoves(position);
  const fair = moves.filter((m) => m.captured && worth(m.captured) >= worth(m.piece));
  const from = fair.length ? fair : moves;
  return from[Math.floor(Math.random() * from.length)];
}

// Asks the engine in a Web Worker so the page never stutters while it thinks.
// If a worker cannot start, or dies, the same search runs on the main thread
// for a shorter time instead. One question at a time; every question gets a move
// unless it is cancelled.
function createEngine() {
  let worker = null;
  let broken = false; // workers do not work here, so stop trying
  let job = null; // the question being worked on: { id, req, done }
  let lastId = 0;

  const finish = (mine, move) => {
    if (job !== mine) return;
    job = null;
    mine.done(move);
  };

  const thinkHere = async (mine) => {
    const position = parseFen(mine.req.fen);
    let move = null;
    try {
      const { chooseMove } = await import("@/lib/chess/search.js");
      // This search holds the page up, so let the player's own move be drawn
      // and finish its slide first.
      await new Promise((resolve) => setTimeout(resolve, 180));
      if (job !== mine) return;
      const { level, keys, seed } = mine.req;
      move = chooseMove(position, { level, keys, seed, timeMs: 300 }).move;
    } catch {}
    finish(mine, move || plainMove(position));
  };

  const start = () => {
    if (worker || broken) return;
    try {
      worker = new Worker(new URL("../lib/chess/worker.js", import.meta.url), {
        type: "module",
      });
    } catch {
      broken = true;
      return;
    }
    const mine = worker;
    worker.onmessage = (e) => {
      const { id, move } = e.data || {};
      if (!job || id !== job.id) return;
      if (move) finish(job, move);
      else thinkHere(job);
    };
    worker.onerror = () => {
      if (worker !== mine) return;
      broken = true;
      end();
      if (job) thinkHere(job);
    };
  };

  const end = () => {
    if (worker) worker.terminate();
    worker = null;
  };

  start();

  return {
    // Calls done(move) once. Returns a function that cancels the question.
    ask(req, done) {
      const mine = { id: ++lastId, req, done };
      job = mine;
      start();
      if (worker) worker.postMessage({ id: mine.id, ...req });
      else thinkHere(mine);
      return () => {
        if (job !== mine) return;
        job = null;
        // A search cannot be interrupted from outside, and the next question
        // would have to wait for it, so the worker is swapped for a fresh one.
        end();
        start();
      };
    },
    stop() {
      job = null;
      end();
    },
  };
}

// -------------------------------------------------------------------- words

function resultText(state) {
  const { reason, winner } = state.result;
  const two = state.level === "two";
  const youWin = winner === state.humanSide;
  switch (reason) {
    case "checkmate":
      if (two) return `Checkmate. ${SIDE_NAME[winner]} wins.`;
      return youWin ? "Checkmate. You win." : "Checkmate. The computer wins.";
    case "resign":
      if (two) return `${SIDE_NAME[otherSide(winner)]} resigned. ${SIDE_NAME[winner]} wins.`;
      return youWin ? "The computer resigned. You win." : "You resigned. The computer wins.";
    case "stalemate":
      return "Stalemate. It's a draw.";
    case "repetition":
      return "Draw by repetition.";
    case "fifty":
      return "Draw by the fifty-move rule.";
    default:
      return "Draw. Neither side can checkmate.";
  }
}

function statusText(state, check) {
  if (state.result) return resultText(state);
  const turn = last(state.positions).turn;
  if (state.promo) return "Choose a piece.";
  if (state.level === "two") return `${SIDE_NAME[turn]} to move${check ? ". Check." : "."}`;
  if (turn !== state.humanSide) return "Thinking...";
  return check ? "Your move. Check." : "Your move.";
}

// What a screen reader hears after each move, e.g. "Black: knight f6, check", or
// after an undo. The move number is there so that two undos in a row are not the
// same sentence, which would not be read out again.
function announceText(state) {
  if (state.note) {
    const { full, turn } = last(state.positions);
    return `${state.note} Move ${full}, ${SIDE_NAME[turn]} to move.`;
  }
  if (state.result && state.result.reason === "resign") return resultText(state);
  if (!state.moves.length) return "";
  const m = last(state.moves);
  const text = last(state.sans);
  const who = SIDE_NAME[sideOfPiece(m.piece)];
  let what;
  if (m.castle) {
    what = m.castle === "k" ? "castles kingside" : "castles queenside";
  } else {
    const name = PIECE_NAMES[m.piece.toLowerCase()];
    what = `${name} ${m.captured || m.ep ? "takes " : ""}${squareName(m.to)}`;
    if (m.promotion) what += `, promotes to ${PIECE_NAMES[m.promotion]}`;
  }
  if (text.endsWith("#")) what += ", checkmate";
  else if (text.endsWith("+")) what += ", check";
  const end = state.result ? ` ${resultText(state)}` : "";
  return `${who}: ${what}.${end}`;
}

function squareLabel(piece, sq, marks) {
  const name = piece
    ? `${SIDE_NAME[sideOfPiece(piece)]} ${PIECE_NAMES[piece.toLowerCase()]}, ${squareName(sq)}`
    : squareName(sq);
  const extra = [];
  if (marks.selected) extra.push("picked up");
  if (marks.target) extra.push(marks.capture ? "can capture here" : "can move here");
  if (marks.check) extra.push("king in check");
  return extra.length ? `${name}, ${extra.join(", ")}` : name;
}

// ------------------------------------------------------------------- pieces

// What each side has taken, from the move list, biggest first.
function takenPieces(moves) {
  const taken = { w: [], b: [] };
  for (const m of moves) {
    if (m.captured) taken[sideOfPiece(m.piece)].push(m.captured.toLowerCase());
  }
  for (const side of ["w", "b"]) {
    taken[side].sort((x, y) => "qrbnp".indexOf(x) - "qrbnp".indexOf(y));
  }
  return taken;
}

// White's lead in points, or Black's if it is negative. Counted from the pieces
// on the board, because a promoted pawn is worth more than what was captured.
function pointLead(board) {
  let lead = 0;
  for (const p of board) {
    const value = p ? PIECE_VALUE[p.toLowerCase()] || 0 : 0;
    lead += isWhitePiece(p) ? value : -value;
  }
  return lead;
}

function Captured({ side, list }) {
  if (!list.length) return null;
  // `side` is who took them, so what is shown are the other colour's pieces.
  const shown = otherSide(side);
  return (
    <div className="flex min-h-6 items-center gap-2">
      <span className="w-14 shrink-0 text-[10px] tracking-wider text-accent-muted">
        BY {SIDE_NAME[side].toUpperCase()}
      </span>
      <div
        className="flex flex-wrap items-center"
        role="img"
        aria-label={`${SIDE_NAME[side]} has taken ${list.map((t) => PIECE_NAMES[t]).join(", ")}`}
      >
        {/* Pieces of one kind stand close together, with a gap to the next kind */}
        {list.map((t, i) => (
          <Piece
            key={i}
            side={shown}
            type={t}
            className={`h-5 w-5 ${t === list[i + 1] ? "-mr-1.5" : "mr-0.5"}`}
          />
        ))}
      </div>
    </div>
  );
}

// -------------------------------------------------------------------- board

function Board({ state, dispatch, reduced }) {
  const buttonHover = useCursorHover("button");
  const pos = last(state.positions);
  const { flipped, selected, legal, anim, promo, result, viewing } = state;

  const gridRef = useRef(null);
  const btnRefs = useRef([]);
  const down = useRef(null); // the press in progress: where, and whether it became a drag
  const returnTimer = useRef(0);
  const floatRef = useRef(null);
  const [focusSq, setFocusSq] = useState(-1);
  const [drag, setDrag] = useState(null);
  const [hoverSq, setHoverSq] = useState(-1);

  useEffect(() => () => clearTimeout(returnTimer.current), []);

  const human = isHumanTurn(state);
  const canMove = human && !result && !promo;
  // Whose pieces can be picked up: with two players, whoever's turn it is.
  const mover = pos.turn;

  const targets = new Map();
  if (selected !== -1 && canMove) {
    for (const m of legal) {
      if (m.from === selected) targets.set(m.to, Boolean(m.captured || m.ep));
    }
  }

  const lastMove = state.moves.length ? last(state.moves) : null;
  const checkSq = inCheck(pos) ? kingSquare(pos, pos.turn) : -1;
  const defaultFocus = selected !== -1 ? selected : flipped ? 12 : 52;
  const tabSq = focusSq !== -1 ? focusSq : defaultFocus;

  // A game that ends on the board leaves a moment to see how, before the message
  // covers it. A finished game that is loaded again shows the message at once.
  const [shownEnd, setShownEnd] = useState(result);
  const endOpen = Boolean(result) && shownEnd === result && !viewing;
  useEffect(() => {
    if (!result || shownEnd === result) return;
    const pause = result.reason === "resign" ? 0 : END_PAUSE_MS;
    const t = setTimeout(() => setShownEnd(result), pause);
    return () => clearTimeout(t);
  }, [result, shownEnd]);

  // When the promotion choice or the end message goes, the button that had the
  // focus goes with it. Hand the focus back to the board, so someone on the
  // keyboard goes on from the square they were on.
  const covered = Boolean(promo) || endOpen;
  const wasCovered = useRef(false);
  useEffect(() => {
    const uncovered = wasCovered.current && !covered;
    wasCovered.current = covered;
    if (!uncovered || document.activeElement !== document.body) return;
    const square = btnRefs.current[tabSq];
    if (square) square.focus({ preventScroll: true });
  }, [covered, tabSq]);

  // The square under a point, or -1 off the board.
  const squareAt = (x, y) => {
    if (!gridRef.current) return -1;
    const r = gridRef.current.getBoundingClientRect();
    const col = Math.floor(((x - r.left) / r.width) * 8);
    const row = Math.floor(((y - r.top) / r.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return -1;
    return mirror(row * 8 + col, flipped);
  };

  const endDrag = () => {
    down.current = null;
    setDrag(null);
    setHoverSq(-1);
  };

  const onPointerDown = (e) => {
    if (!canMove) return;
    // One finger at a time: a second one must not take over from the first.
    if (down.current && down.current.id !== e.pointerId) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const sq = squareAt(e.clientX, e.clientY);
    if (sq < 0) return;
    const piece = pos.board[sq];
    const own = piece !== "" && sideOfPiece(piece) === mover;
    down.current = {
      id: e.pointerId,
      sq,
      x: e.clientX,
      y: e.clientY,
      own,
      wasSelected: selected === sq,
      startPx: e.pointerType === "mouse" ? DRAG_START_PX : DRAG_START_PX_TOUCH,
      touch: e.pointerType === "touch",
      active: false,
    };
    // Capture keeps every later move and the release with the board, even when
    // the pointer leaves it.
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    // Pick the piece up at once, so its dots are there before it is dragged.
    if (own && selected !== sq) dispatch({ type: "select", sq });
  };

  const onPointerMove = (e) => {
    const d = down.current;
    if (!d || e.pointerId !== d.id || !d.own || !gridRef.current) return;
    const r = gridRef.current.getBoundingClientRect();
    const starts = !d.active;
    if (starts) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < d.startPx) return;
      d.active = true;
      d.size = (r.width / 8) * (d.touch ? TOUCH_PIECE : 1);
      clearTimeout(returnTimer.current);
    }
    // Under a mouse or pen the piece is centred; on a finger it stands on the tip.
    const x = e.clientX - r.left - d.size / 2;
    const y = e.clientY - r.top - d.size * (d.touch ? 1 : 0.5);
    if (starts) {
      setDrag({
        from: d.sq,
        piece: pos.board[d.sq],
        size: d.size,
        touch: d.touch,
        x,
        y,
        scale: 1,
        returning: false,
      });
    }
    // The floating piece is moved straight on the page, not through React state,
    // so it follows the pointer exactly at any frame rate.
    if (floatRef.current) {
      floatRef.current.style.transform = `translate(${x}px, ${y}px)`;
    }
    const over = squareAt(e.clientX, e.clientY);
    setHoverSq((prev) => (prev === over ? prev : over));
  };

  const onPointerUp = (e) => {
    const d = down.current;
    if (!d || e.pointerId !== d.id) return;
    if (d.active) {
      const to = squareAt(e.clientX, e.clientY);
      if (to >= 0 && targets.has(to)) {
        dispatch({ type: "drop", from: d.sq, to });
        endDrag();
        return;
      }
      // Not a legal square: the piece slides back to where it was.
      down.current = null;
      setHoverSq(-1);
      if (reduced) {
        setDrag(null);
        return;
      }
      const r = gridRef.current
        ? gridRef.current.getBoundingClientRect()
        : { width: 0, height: 0 };
      const col = mirror(d.sq, flipped) % 8;
      const row = Math.floor(mirror(d.sq, flipped) / 8);
      setDrag((prev) =>
        prev && {
          ...prev,
          returning: true,
          scale: r.width / 8 / prev.size,
          x: (col * r.width) / 8,
          y: (row * r.height) / 8,
        }
      );
      clearTimeout(returnTimer.current);
      returnTimer.current = setTimeout(() => setDrag(null), RETURN_MS + 20);
      return;
    }
    down.current = null;
    const sq = squareAt(e.clientX, e.clientY);
    if (sq !== d.sq) return;
    // A tap. A piece picked up by this very press stays picked up; tapping one
    // that was already picked up puts it down.
    if (d.own && !d.wasSelected) return;
    dispatch({ type: "select", sq });
  };

  // The finger turned into a scroll, or the system took the pointer. Another
  // finger being taken away does not touch the drag.
  const onPointerLost = (e) => {
    if (down.current && down.current.id === e.pointerId) endDrag();
  };

  // The promotion choice keeps the keyboard to itself until it is answered.
  const onPromoKeyDown = (e) => {
    if (e.key === "Escape") {
      dispatch({ type: "clear" });
      return;
    }
    if (e.key !== "Tab") return;
    const buttons = e.currentTarget.querySelectorAll("button");
    const first = buttons[0];
    const final = buttons[buttons.length - 1];
    const at = document.activeElement;
    if (e.shiftKey && (at === first || at === e.currentTarget)) {
      e.preventDefault();
      final.focus();
    } else if (!e.shiftKey && at === final) {
      e.preventDefault();
      first.focus();
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      if (down.current) endDrag();
      dispatch({ type: "clear" });
      return;
    }
    const steps = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const step = steps[e.key];
    const cell = e.target.closest ? e.target.closest("[data-sq]") : null;
    if (!step || !cell) return;
    e.preventDefault();
    const at = mirror(Number(cell.dataset.sq), flipped);
    const row = Math.floor(at / 8) + step[0];
    const col = (at % 8) + step[1];
    if (row < 0 || row > 7 || col < 0 || col > 7) return;
    const next = mirror(row * 8 + col, flipped);
    setFocusSq(next);
    if (btnRefs.current[next]) btnRefs.current[next].focus();
  };

  const squares = [];
  for (let i = 0; i < 64; i++) {
    const sq = mirror(i, flipped);
    const col = i % 8;
    const row = Math.floor(i / 8);
    const piece = pos.board[sq];
    const isTarget = targets.has(sq);
    const isCapture = isTarget && targets.get(sq);
    const isSelected = sq === selected;
    const isCheck = sq === checkSq;
    const isLast = lastMove && (sq === lastMove.from || sq === lastMove.to);
    const light = (Math.floor(sq / 8) + (sq % 8)) % 2 === 0;
    const tints = [];
    if (isLast) tints.push(TINT_LAST);
    if (isSelected) tints.push(TINT_SELECTED);
    if (isCheck) tints.push(TINT_CHECK);
    const hovered = drag && sq === hoverSq && isTarget;
    const movable = canMove && piece !== "" && sideOfPiece(piece) === mover;

    // The piece that has just arrived slides in from where it left. The rook of
    // a castling slides too.
    let slide = null;
    if (anim && !reduced && anim.ply === state.moves.length) {
      const m = anim.move;
      let from = -1;
      if (sq === m.to) from = m.from;
      else if (m.castle && sq === m.to + (m.castle === "k" ? -1 : 1)) {
        from = m.castle === "k" ? m.to + 1 : m.to - 2;
      }
      if (from !== -1) {
        const f = mirror(from, flipped);
        slide = {
          "--dx": `${((f % 8) - col) * 100}%`,
          "--dy": `${(Math.floor(f / 8) - row) * 100}%`,
        };
      }
    }

    squares.push(
      <button
        key={sq}
        ref={(el) => {
          btnRefs.current[sq] = el;
        }}
        type="button"
        data-sq={sq}
        tabIndex={sq === tabSq ? 0 : -1}
        aria-label={squareLabel(piece, sq, {
          selected: isSelected,
          target: isTarget,
          capture: isCapture,
          check: isCheck,
        })}
        aria-pressed={isSelected}
        onFocus={() => setFocusSq(sq)}
        // Mouse and touch go through the pointer handlers; a click with no
        // detail is the keyboard (or a screen reader) pressing Enter or Space.
        onClick={(e) => {
          if (e.detail === 0) dispatch({ type: "select", sq });
        }}
        className="relative block h-full w-full p-0 focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        style={{
          backgroundColor: light ? SQUARE_LIGHT : SQUARE_DARK,
          backgroundImage: tints.length
            ? tints.map((t) => `linear-gradient(${t}, ${t})`).join(", ")
            : undefined,
          boxShadow: isCheck
            ? "inset 0 0 0 3px #ff6b6b"
            : hovered
              ? "inset 0 0 0 3px rgba(87, 193, 34, 0.9)"
              : undefined,
          // Pieces that can be dragged must not let the finger scroll the page;
          // every other square leaves scrolling alone.
          touchAction: movable ? "none" : "manipulation",
          zIndex: slide ? 5 : undefined,
        }}
      >
        {col === 0 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-[4%] top-[3%] leading-none text-white/45"
            style={{ fontSize: "max(8px, 2.3cqw)" }}
          >
            {8 - Math.floor(sq / 8)}
          </span>
        )}
        {row === 7 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[3%] right-[5%] leading-none text-white/45"
            style={{ fontSize: "max(8px, 2.3cqw)" }}
          >
            {"abcdefgh"[sq % 8]}
          </span>
        )}
        {isTarget &&
          (isCapture ? (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[5%] rounded-full"
              style={{ border: `3px solid ${MARK}` }}
            />
          ) : (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute rounded-full"
              style={{ left: "37%", top: "37%", width: "26%", height: "26%", background: MARK }}
            />
          ))}
        {piece && (
          <span
            key={slide ? `s${state.moves.length}` : "still"}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 p-[5%] ${slide ? "chess-slide" : ""}`}
            style={{ ...slide, opacity: drag && drag.from === sq ? 0.3 : 1 }}
          >
            <Piece
              side={sideOfPiece(piece)}
              type={piece.toLowerCase()}
              className="h-full w-full"
            />
          </span>
        )}
      </button>
    );
  }

  const promoSide = pos.turn;

  return (
    <div
      className="relative w-full rounded-lg border border-border bg-dark-secondary select-none touch-wide:col-start-1 touch-wide:row-start-2"
      style={{
        aspectRatio: "1 / 1",
        containerType: "inline-size",
        // A dragged piece may stick out over the edge. This keeps it from making
        // the page scroll when it does.
        contain: "layout",
        WebkitTouchCallout: "none",
        WebkitUserSelect: "none",
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        ref={gridRef}
        role="group"
        aria-label="Chess board"
        inert={Boolean(promo)}
        className="grid h-full w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-[7px]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerLost}
        // In case a release never arrives. It also comes after every normal
        // release, when there is nothing left to end. A touch first belongs to the
        // button it landed on; losing that one means nothing.
        onLostPointerCapture={(e) => {
          if (e.target === e.currentTarget) onPointerLost(e);
        }}
        onKeyDown={onKeyDown}
      >
        {squares}
      </div>

      {/* The square a finger is over, marked wider than the finger so that it is
          always clear where the piece will land */}
      {drag && drag.touch && hoverSq !== -1 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[7px]"
        >
          <div
            className="absolute rounded-full"
            style={{
              width: "25%",
              height: "25%",
              left: `${(mirror(hoverSq, flipped) % 8) * 12.5 - 6.25}%`,
              top: `${Math.floor(mirror(hoverSq, flipped) / 8) * 12.5 - 6.25}%`,
              background: targets.has(hoverSq) ? TINT_LAST : "rgba(255, 255, 255, 0.1)",
            }}
          />
        </div>
      )}

      {drag && (
        <div
          ref={floatRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 z-30 origin-top-left"
          style={{
            width: drag.size,
            height: drag.size,
            transform: `translate(${drag.x}px, ${drag.y}px) scale(${drag.scale})`,
            transition: drag.returning ? `transform ${RETURN_MS}ms ease-out` : "none",
          }}
        >
          <Piece
            side={sideOfPiece(drag.piece)}
            type={drag.piece.toLowerCase()}
            className="h-full w-full scale-[1.12] p-[5%]"
          />
        </div>
      )}

      {promo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose a piece for the pawn"
          // Takes the focus if the space around the buttons is clicked, so that
          // Escape goes on working.
          tabIndex={-1}
          onKeyDown={onPromoKeyDown}
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-[7px] bg-black/75 outline-none"
        >
          <p className="text-xs tracking-wider text-accent-muted">PROMOTE TO</p>
          <div className="flex w-[88%] gap-2">
            {["q", "r", "b", "n"].map((t, i) => (
              <button
                key={t}
                type="button"
                autoFocus={i === 0}
                aria-label={PIECE_NAMES[t]}
                {...buttonHover}
                onClick={() => dispatch({ type: "promote", piece: t })}
                className="aspect-square flex-1 border border-border bg-dark-secondary p-1 transition-colors hover:border-accent focus-visible:border-accent"
              >
                <Piece side={promoSide} type={t} className="h-full w-full" />
              </button>
            ))}
          </div>
          <button
            type="button"
            {...buttonHover}
            onClick={() => dispatch({ type: "clear" })}
            className="px-4 py-2 text-xs touch-ui:min-h-11 tracking-wider text-accent-muted transition-colors hover:text-accent"
          >
            CANCEL
          </button>
        </div>
      )}

      {/* A solid band for the words, and only a light shade over the rest, so the
          final position can still be read around it. On a small board the band
          is tighter. */}
      {endOpen && (
        <div className="absolute inset-0 z-20 flex items-center rounded-[7px] bg-black/35">
          <div className="flex w-full flex-col items-center gap-3 border-y border-border bg-dark/90 px-4 py-4 text-center @max-xs:gap-2 @max-xs:px-2 @max-xs:py-2.5">
            <div className="text-lg font-bold text-white sm:text-2xl @max-xs:text-base">{resultText(state)}</div>
            <div className="flex flex-wrap items-center justify-center gap-3 @max-xs:gap-2">
              <button
                type="button"
                autoFocus
                {...buttonHover}
                onClick={() => dispatch({ type: "new", roll: rollSide() })}
                className="border border-accent px-5 py-2 text-sm @max-xs:px-2.5 @max-xs:py-1.5 @max-xs:text-xs tracking-wider text-accent transition-all duration-200 hover:bg-accent hover:text-black"
              >
                PLAY AGAIN
              </button>
              <button
                type="button"
                {...buttonHover}
                onClick={() => dispatch({ type: "view" })}
                className="border border-border px-5 py-2 text-sm @max-xs:px-2.5 @max-xs:py-1.5 @max-xs:text-xs tracking-wider text-accent-muted transition-colors hover:border-accent hover:text-accent"
              >
                VIEW BOARD
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------------- panel

const ACTION_BUTTON =
  "border border-border px-2 py-2 text-[11px] tracking-wider sm:px-3 sm:text-xs text-accent-muted transition-colors hover:border-accent hover:text-accent disabled:pointer-events-none disabled:opacity-35 touch-ui:min-h-11 touch-ui:min-w-11";

function Choice({ label, options, value, onPick, hover }) {
  return (
    <div role="group" aria-label={label}>
      <div className="mb-1.5 text-[10px] tracking-wider text-accent-muted">
        {label.toUpperCase()}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map(([id, text]) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            {...hover}
            onClick={() => onPick(id)}
            className={`border px-2.5 py-1.5 text-[11px] tracking-wider transition-colors touch-ui:min-h-11 ${
              value === id
                ? "border-accent text-accent"
                : "border-border text-accent-muted hover:text-white"
            }`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function MoveList({ sans }) {
  const boxRef = useRef(null);
  // Keep the newest move in view by moving the box itself, never the page.
  useEffect(() => {
    const box = boxRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [sans.length]);

  const rows = [];
  for (let i = 0; i < sans.length; i += 2) rows.push(i);
  return (
    <div
      ref={boxRef}
      className="max-h-44 min-h-16 flex-1 overflow-y-auto md:max-h-none md:basis-0 touch-wide:max-h-none rounded border border-border bg-dark-secondary px-2 py-1.5 font-mono text-xs"
    >
      {rows.length === 0 ? (
        <p className="font-sans text-accent-muted">No moves yet.</p>
      ) : (
        <ol className="m-0 list-none p-0">
          {rows.map((i) => (
            <li key={i} className="grid grid-cols-[2.25rem_5.5rem_1fr] py-px">
              <span className="text-accent-muted">{i / 2 + 1}.</span>
              <span className={i === sans.length - 1 ? "text-accent" : "text-white"}>{sans[i]}</span>
              <span className={i + 1 === sans.length - 1 ? "text-accent" : "text-white"}>
                {sans[i + 1] || ""}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the game

export default function ChessGame() {
  const buttonHover = useCursorHover("button");
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [state, dispatch] = useReducer(reducer, undefined, initGame);
  // Which risky button has been pressed once and waits for a second press.
  const [armed, setArmed] = useState(null);
  const engineRef = useRef(null);
  const soundRef = useRef({ plies: state.moves.length, over: Boolean(state.result) });

  const pos = last(state.positions);
  const check = inCheck(pos);
  const { req, level, keys, positions, result, promo } = state;
  const engineTurn = !result && !promo && !isHumanTurn(state);

  useEffect(() => {
    const engine = createEngine();
    engineRef.current = engine;
    return () => {
      engine.stop();
      engineRef.current = null;
    };
  }, []);

  // Ask for the computer's move whenever it is its turn. Any change (a move, an
  // undo, a new game, another level) runs the cleanup first, which cancels the
  // old question.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineTurn || !engine) return;
    let timer = 0;
    const started = performance.now();
    const cancel = engine.ask(
      {
        fen: toFen(last(positions)),
        keys,
        level,
        seed: Math.floor(Math.random() * 2147483647),
      },
      (move) => {
        const wait = Math.max(0, MIN_REPLY_MS - (performance.now() - started));
        timer = setTimeout(() => dispatch({ type: "engine", id: req, move }), wait);
      }
    );
    return () => {
      cancel();
      clearTimeout(timer);
    };
  }, [engineTurn, req, level, keys, positions]);

  // Save after every change.
  const { settings, humanSide, gameSide, flipped, moves } = state;
  useEffect(() => {
    saveGame({ settings, level, humanSide, gameSide, flipped, moves, result });
  }, [settings, level, humanSide, gameSide, flipped, moves, result]);

  // Sounds, for moves that were made and not for ones undone or loaded.
  const plies = moves.length;
  const lastSan = state.sans.length ? last(state.sans) : "";
  const lastMove = plies ? last(moves) : null;
  useEffect(() => {
    const before = soundRef.current;
    soundRef.current = { plies, over: Boolean(result) };
    if (result && !before.over) {
      if (!result.winner) sChessEnd("draw");
      else if (level === "two" || result.winner === humanSide) sChessEnd("win");
      else sChessEnd("lose");
    } else if (plies === before.plies + 1 && lastMove) {
      if (lastMove.promotion) sChessPromote();
      else if (lastSan.endsWith("+") || lastSan.endsWith("#")) sChessCheck();
      else if (lastMove.castle) sChessCastle();
      else if (lastMove.captured || lastMove.ep) sChessCapture();
      else sChessMove();
    }
  }, [plies, result, level, humanSide, lastSan, lastMove]);

  // A risky button disarms itself after a few seconds.
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(null), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  const pressRisky = (kind, run) => {
    if (armed === kind) {
      setArmed(null);
      run();
    } else {
      setArmed(kind);
    }
  };

  const inProgress = !result && state.moves.length > 0;
  const newGame = () => dispatch({ type: "new", roll: rollSide() });
  const pickSetting = (key) => (value) =>
    dispatch({ type: "setting", key, value, roll: rollSide() });
  const canUndo = (result && result.reason === "resign") || undoTarget(state) >= 0;
  const waitsForNext =
    state.settings.side !== state.gameSide ||
    (state.settings.opponent === "two") !== (state.level === "two");
  const taken = takenPieces(state.moves);
  const lead = pointLead(pos.board);

  return (
    // The second row takes whatever height the panel needs beyond the board, so
    // the board stays right under the status line however much is captured.
    <div className="flex w-full max-w-[500px] flex-col gap-4 md:max-w-[56rem] md:grid md:grid-cols-[minmax(0,500px)_minmax(11rem,1fr)] md:grid-rows-[auto_1fr] md:items-start md:gap-x-4 touch-wide:max-w-none touch-wide:grid touch-wide:grid-cols-[var(--bw)_minmax(13rem,20rem)] touch-wide:items-start touch-wide:justify-center touch-wide:gap-x-4 touch-wide:gap-y-2 touch-wide:[--bw:min(500px,calc(100svh-7.5rem),calc(100vw-18rem))]">
      <style>{CSS}</style>
      <PieceSprite />

      {/* Whose turn it is, or how the game ended */}
      <div className="flex min-h-6 items-center justify-between text-sm md:col-start-1 md:row-start-1 touch-wide:col-start-1 touch-wide:row-start-1">
        <span className={result ? "font-bold text-white" : "text-white"}>
          {statusText(state, check)}
        </span>
        {result && state.viewing && (
          <button
            type="button"
            {...buttonHover}
            onClick={newGame}
            className="text-xs tracking-wider text-accent transition-colors hover:text-white"
          >
            PLAY AGAIN
          </button>
        )}
      </div>

      <div className="md:col-start-1 md:row-start-2 touch-wide:contents">
        <Board state={state} dispatch={dispatch} reduced={reduced} />
      </div>

      {/* Spoken after each move */}
      <p role="status" aria-live="polite" className="sr-only">
        {announceText(state)}
      </p>

      <div className="flex min-h-0 flex-col gap-4 md:col-start-2 md:row-span-2 md:row-start-1 md:min-h-[calc(500px+2.5rem)] touch-wide:col-start-2 touch-wide:row-span-2 touch-wide:row-start-1 touch-wide:h-[calc(var(--bw)+2rem)] touch-wide:min-h-0 touch-wide:overflow-y-auto">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            {...buttonHover}
            onClick={() => (inProgress ? pressRisky("new", newGame) : newGame())}
            className={ACTION_BUTTON}
          >
            {armed === "new" ? "START OVER?" : "NEW GAME"}
          </button>
          <button
            type="button"
            {...buttonHover}
            disabled={!canUndo}
            onClick={() => dispatch({ type: "undo" })}
            className={ACTION_BUTTON}
          >
            UNDO
          </button>
          <button
            type="button"
            {...buttonHover}
            onClick={() => dispatch({ type: "flip" })}
            className={ACTION_BUTTON}
          >
            FLIP
          </button>
          <button
            type="button"
            {...buttonHover}
            disabled={Boolean(result)}
            onClick={() => pressRisky("resign", () => dispatch({ type: "resign" }))}
            className={ACTION_BUTTON}
          >
            {armed === "resign" ? "SURE?" : "RESIGN"}
          </button>
        </div>

        {/* Beside the board the choices come first, so a new visitor sees them
            without scrolling. Under it or in the short sideways panel they come
            last, because there the captures and moves are wanted more often. */}
        <div className="order-1 flex flex-col gap-3 md:order-none touch-wide:order-1">
          <Choice
            label="Opponent"
            options={LEVELS}
            value={state.settings.opponent}
            onPick={pickSetting("opponent")}
            hover={buttonHover}
          />
          {state.settings.opponent !== "two" && (
            <Choice
              label="You play"
              options={SIDES}
              value={state.settings.side}
              onPick={pickSetting("side")}
              hover={buttonHover}
            />
          )}
          {waitsForNext && (
            <p className="text-[11px] text-accent-muted">This applies from the next game.</p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-baseline gap-3 text-[10px] tracking-wider text-accent-muted">
            CAPTURED
            {lead !== 0 && (
              <span className="text-xs text-accent">
                {lead > 0 ? "WHITE" : "BLACK"} +{Math.abs(lead)}
              </span>
            )}
          </div>
          {taken.w.length + taken.b.length === 0 && (
            <p className="text-xs text-accent-muted">Nothing yet.</p>
          )}
          <Captured side="w" list={taken.w} />
          <Captured side="b" list={taken.b} />
        </div>

        <MoveList sans={state.sans} />

        <p className="order-2 text-[11px] text-accent-muted">
          <span className="touch-ui:hidden">Click or drag a piece. Arrow keys and Enter work too.</span>
          <span className="hidden touch-ui:inline">Tap or drag a piece.</span>
        </p>
      </div>
    </div>
  );
}
