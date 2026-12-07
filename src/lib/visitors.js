// Shared by the visitor-count API route and the footer that shows the count.
//
// Each browser picks one random ID (crypto.randomUUID) and keeps it in
// localStorage. The server adds it to a Redis set; the set's size is the number
// of unique visitors. Nothing personal (IP, user agent) is stored.
//
//   GET  /api/visitors              -> 200 { count }
//   POST /api/visitors  { id }      -> 200 { count }  (records this browser once)
//   Bad or missing id               -> 400 { error }
//   Storage not configured / down   -> 503 { count: null }

export const VISITORS_ENDPOINT = "/api/visitors";

// localStorage key that holds this browser's visitor ID.
export const VISITOR_ID_STORAGE_KEY = "portfolio:visitor-id";

// How often an open page refreshes the count while the line is on screen.
export const VISITORS_POLL_MS = 10_000;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isVisitorId(value) {
  return typeof value === "string" && UUID_PATTERN.test(value);
}
