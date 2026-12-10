// Runs the chess search off the main thread so the page never stutters.
// in:  { id, fen, keys, level, seed }    out: { id, move } or { id, error }
import { parseFen } from "./rules.js";
import { chooseMove } from "./search.js";

self.onmessage = (event) => {
  const { id, fen, keys, level, seed } = event.data || {};
  try {
    const position = parseFen(fen);
    if (!position) throw new Error("bad position");
    const result = chooseMove(position, { level, keys: keys || [], seed });
    self.postMessage({ id, move: result.move });
  } catch (error) {
    self.postMessage({ id, error: String((error && error.message) || error) });
  }
};
