// King's Gambit: all the pixel art. Every picture is rows of characters plus a
// palette, drawn once to an offscreen canvas at the pixel scale in use and then
// reused, so a frame is only a few hundred cheap drawImage calls.
//
// Small things (ship, shots, pickups, icons, digits) are written out by hand as
// strings. The chess pieces and the five bosses are lathe-turned shapes, like
// real chess pieces, so a tiny painter below builds their rows (outline, light
// from the left, shading bands) and hands back plain strings, which go through
// exactly the same bake path as the hand-drawn art. That keeps the family of
// pieces consistent and lets the 50 x 50 bosses be tuned in minutes.
//
// One art pixel is 2 field units everywhere (a pawn is 12 x 12 pixels), so the
// art stays whole pixels down to a 260 px wide board (about 1 device pixel per
// art pixel) and is 4 device pixels at a 500 px board on a 2x screen.
//
// This module touches no DOM at load, so it also imports in plain Node.

import { SQ } from "./config.js";

export const COL = {
  ink: "#060609",
  white: "#e7e9ec",
  forest: "#0a8a58",
  spring: "#57c122",
  yg: "#9bd419",
  citron: "#e9f52b",
  red: "#e53e3e", // enemy shots only
};

export const PX = 2; // field units per art pixel

// ---------------------------------------------------------------------------
// The painter: a character grid, masks, shapes and shading.

const E = ".";
const cv = (w, h) => ({ w, h, g: new Array(w * h).fill(E) });
const mk = (c) => new Uint8Array(c.w * c.h);

// A lathe: [row, half width] pairs, widths interpolated between rows.
function lathe(c, prof, cx = (c.w - 1) / 2, m = mk(c)) {
  for (let i = 0; i < prof.length - 1; i++) {
    const [y0, h0] = prof[i];
    const [y1, h1] = prof[i + 1];
    for (let y = y0; y <= y1; y++) {
      if (y < 0 || y >= c.h) continue;
      const t = y1 === y0 ? 0 : (y - y0) / (y1 - y0);
      const hw = h0 + (h1 - h0) * t;
      for (let x = 0; x < c.w; x++) if (Math.abs(x - cx) <= hw) m[y * c.w + x] = 1;
    }
  }
  return m;
}
function ellipse(c, cx, cy, rx, ry, m = mk(c)) {
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) m[y * c.w + x] = 1;
    }
  return m;
}
function rect(c, x0, y0, x1, y1, m = mk(c)) {
  for (let y = Math.max(0, y0); y <= Math.min(c.h - 1, y1); y++)
    for (let x = Math.max(0, x0); x <= Math.min(c.w - 1, x1); x++) m[y * c.w + x] = 1;
  return m;
}
// Point-in-polygon at pixel centres.
function poly(c, pts, m = mk(c)) {
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) m[y * c.w + x] = 1;
    }
  return m;
}
const scalePts = (pts, sx, sy = sx) => pts.map(([x, y]) => [x * sx, y * sy]);
function cut(c, m) {
  for (let i = 0; i < m.length; i++) if (m[i]) c.g[i] = E;
}
function put(c, x, y, ch) {
  if (x >= 0 && y >= 0 && x < c.w && y < c.h) c.g[y * c.w + x] = ch;
}
function line(c, x0, y0, x1, y1, ch, thick = 1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n);
    const y = Math.round(y0 + ((y1 - y0) * i) / n);
    for (let a = 0; a < thick; a++) for (let b = 0; b < thick; b++) put(c, x + a, y + b, ch);
  }
}
function at(c, x, y) {
  return x < 0 || y < 0 || x >= c.w || y >= c.h ? E : c.g[y * c.w + x];
}

// Paint a mask in four bands across each run (light on the left), so a round
// part reads as round. `under` darkens the bottom edge for a seam below it.
function paint(c, m, mat, o = {}) {
  const [b1, b2, b3] = o.bands || [0.24, 0.58, 0.86];
  for (let y = 0; y < c.h; y++) {
    let x = 0;
    while (x < c.w) {
      if (!m[y * c.w + x]) {
        x++;
        continue;
      }
      let x1 = x;
      while (x1 + 1 < c.w && m[y * c.w + x1 + 1]) x1++;
      const n = x1 - x + 1;
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        let ch = n <= 2 ? mat.M : u < b1 ? mat.L : u < b2 ? mat.M : u < b3 ? mat.D : mat.K;
        if (o.under && !(y + 1 < c.h && m[(y + 1) * c.w + x + i])) ch = mat.K;
        if (o.top && !(y > 0 && m[(y - 1) * c.w + x + i])) ch = mat.L;
        c.g[y * c.w + x + i] = ch;
      }
      x = x1 + 1;
    }
  }
}
// The light outline round the whole silhouette: it is what makes a dark green
// piece readable on the ink board at a glance. The underside stays dark (a lit
// bottom edge would make every piece look like it stands on a slab), except above
// row `jaw`: a knight's chin needs its line closed, or the steps read as teeth.
function rim(c, jaw = 0) {
  const hits = [];
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      if (c.g[y * c.w + x] === E) continue;
      if (at(c, x - 1, y) === E || at(c, x + 1, y) === E || at(c, x, y - 1) === E || (y < jaw && at(c, x, y + 1) === E)) hits.push(y * c.w + x);
    }
  for (const i of hits) c.g[i] = "R";
}
const rows = (c) => {
  const out = [];
  for (let y = 0; y < c.h; y++) out.push(c.g.slice(y * c.w, (y + 1) * c.w).join(""));
  return out;
};

// ---------------------------------------------------------------------------
// Palettes. R rim, L light, M mid, D dark, K deep; E glow; C citron; W white.

const GREEN = {
  ".": null,
  R: "#c9f2d6",
  L: "#2fbf7e",
  M: "#0a8a58",
  D: "#066b46",
  K: "#03402b",
  E: COL.yg,
  C: COL.citron,
  W: COL.white,
  I: COL.ink,
};
// Guard pawns are the king's own: brighter, with a citron plume.
const GUARD = { ...GREEN, L: "#7fdc3c", M: "#3fa11f", D: "#2a7a1a", K: "#17470f", R: "#e3f7c4" };
// The Black Knight: nearly black green with a spring edge and a hot eye.
const NIGHT = {
  ...GREEN,
  R: "#8fe36a",
  L: "#126b4a",
  M: "#0b4634",
  D: "#072a20",
  K: "#030f0b",
  E: COL.citron,
};
// The King and Queen are lit more warmly.
const ROYAL = { ...GREEN, L: "#4fd37b", M: "#12a063", D: "#0a6e46", K: "#04402c", R: "#e2f8d2", E: COL.citron };
// Used for the Bishops (a touch cooler) and the Tower (stone).
const STONE = { ...GREEN, L: "#26a86f", M: "#0a7c50", D: "#075f40", K: "#033a28" };

const MAT = { L: "L", M: "M", D: "D", K: "K" };

// ---------------------------------------------------------------------------
// The pieces. Each builder returns the rows of one frame; f is 0 or 1.

function pawnRows(f, guard) {
  const c = cv(12, 12);
  const up = f ? 1 : 0;
  paint(c, rect(c, 0, 10, 11, 11), MAT);
  paint(c, lathe(c, [[7, 2.6], [9, 3.9]], 5.5), MAT);
  paint(c, rect(c, 2, 6, 9, 6), MAT, { under: true });
  paint(c, rect(c, 4, 5 - up, 7, 5), MAT);
  paint(c, ellipse(c, 5.5, 3.2 - up * 0.9, 3.0, 2.9), MAT);
  if (guard) {
    // a citron plume: one pixel above, two on the helm
    put(c, 5, 0, "E");
    put(c, 6, 0, "E");
  }
  rim(c);
  return rows(c);
}

function bishopRows(f) {
  const c = cv(15, 15);
  paint(c, rect(c, 1, 13, 13, 14), MAT);
  paint(c, rect(c, 5, 11, 9, 12), MAT);
  paint(c, rect(c, 3, 10, 11, 10), MAT, { under: true });
  paint(c, lathe(c, [[1, 1.0], [3, 3.2], [6, 4.4], [9, 3.9]], 7), MAT);
  paint(c, ellipse(c, 7, 0.4, 1.2, 1.1), MAT);
  // the slit: the diagonal this bishop moves and shoots along
  for (const [x, y] of [[9, 2], [8, 3], [8, 4], [7, 5], [6, 6], [5, 7]]) put(c, x, y, f ? "E" : "K");
  rim(c);
  return rows(c);
}

function rookRows(f) {
  const c = cv(14, 14);
  paint(c, rect(c, 0, 12, 13, 13), MAT);
  paint(c, rect(c, 1, 10, 12, 11), MAT, { under: true });
  paint(c, lathe(c, [[4, 3.6], [9, 4.0]], 6.5), MAT);
  paint(c, rect(c, 0, 2, 13, 3), MAT, { under: true });
  for (const x0 of [0, 5, 10]) paint(c, rect(c, x0, 0, x0 + 3, 1), MAT, { bands: [0.3, 0.6, 0.9] });
  // the arrow slit, which glows a little while the rook is loading
  rect(c, 6, 5, 7, 8).forEach((v, i) => v && (c.g[i] = "K"));
  put(c, 6, 6, f ? "E" : "K");
  put(c, 7, 6, f ? "E" : "K");
  rim(c);
  return rows(c);
}

function queenRows(f) {
  const c = cv(17, 16);
  paint(c, rect(c, 1, 14, 15, 15), MAT);
  paint(c, lathe(c, [[10, 3.0], [13, 4.6]], 8), MAT);
  paint(c, rect(c, 3, 9, 13, 9), MAT, { under: true });
  const peaks = [[1.5, 2.2], [5, 1.2], [8.5, 0.6], [12, 1.2], [15.5, 2.2]];
  const pts = [[0.4, 8.6]];
  peaks.forEach(([x, y], i) => {
    if (i) pts.push([(peaks[i - 1][0] + x) / 2, 5.2]);
    pts.push([x - 1.0, y + 1.0], [x + 1.0, y + 1.0]);
  });
  pts.push([16.6, 8.6]);
  paint(c, poly(c, pts), MAT);
  put(c, 8, 7, "E");
  rim(c);
  // the crown's beads keep their colour after the rim
  for (const [x, y] of peaks) put(c, Math.floor(x), Math.floor(y), f ? "C" : "E");
  return rows(c);
}

// The knight: a horse's head in profile on a turned foot, facing left, the way
// it travels. Drawn pixel by pixel for this game as a mask (# is the piece),
// then painted and dressed like every other piece: a long sloping face, a square
// closed muzzle, two pricked ears and an upright neck that swells to the foot.
const KNIGHT = [
  ".......#..#....",
  ".......##.##...",
  "......#######..",
  ".....########..",
  "....##########.",
  "...###########.",
  "..############.",
  ".#############.",
  "##############.",
  "##############.",
  "######.#######.",
  ".###...#######.",
  "......########.",
  "....##########.",
  "..############.",
  ".##############",
];
function knightRows(f) {
  const c = cv(15, 16);
  const m = mk(c);
  KNIGHT.forEach((r, y) => [...r].forEach((ch, x) => ch === "#" && (m[y * 15 + x] = 1)));
  paint(c, m, MAT);
  // the mane: a dark band down the back of the neck
  for (const [x, y] of [[10, 3], [11, 4], [11, 5], [12, 6], [12, 7], [12, 8], [12, 9], [12, 10], [12, 11], [12, 12]]) put(c, x, y, "K");
  put(c, 6, 4, "K"); // the brow
  put(c, 5, 5, "W"); // the eye
  put(c, 6, 5, f ? "W" : "E");
  put(c, 1, 8, "K"); // nostril
  put(c, 2, 10, "K"); // the shut mouth
  put(c, 3, 10, "K");
  rim(c, 12);
  return rows(c);
}

// ---------------------------------------------------------------------------
// Bosses: the same lathe, much bigger. 50 x 50 art pixels, 100 x 100 units.

function towerRows(f, enraged) {
  const c = cv(50, 50);
  const m = MAT;
  // flared base
  paint(c, lathe(c, [[41, 19], [49, 24.4]], 24.5), m, { bands: [0.16, 0.5, 0.84] });
  paint(c, rect(c, 7, 39, 42, 40), m, { under: true });
  // shaft
  paint(c, lathe(c, [[14, 15.4], [38, 17.0]], 24.5), m, { bands: [0.16, 0.5, 0.84] });
  // brick courses
  for (let y = 17; y <= 37; y += 4) {
    for (let x = 0; x < 50; x++) if (at(c, x, y) !== E && at(c, x, y) !== "R") c.g[y * 50 + x] = "K";
    const off = (y / 4) % 2 ? 0 : 4;
    for (let x = 9 + off; x < 42; x += 8)
      for (let yy = y + 1; yy < y + 4 && yy <= 37; yy++)
        if (at(c, x, yy) !== E) c.g[yy * 50 + x] = "K";
  }
  // overhanging platform and battlements
  paint(c, rect(c, 5, 10, 44, 13), m, { under: true, bands: [0.14, 0.5, 0.86] });
  for (const x0 of [5, 15, 25, 35]) paint(c, rect(c, x0, 2, x0 + 9, 9), m, { bands: [0.2, 0.55, 0.88] });
  // the slits between the battlements are open sky
  for (const x0 of [14, 24, 34]) for (let y = 2; y <= 9; y++) put(c, x0, y, E);
  // the face: two slanted slits, glowing, and a barred gate
  const eye = enraged ? "C" : "E";
  for (let i = 0; i < 6; i++) {
    put(c, 15 + i, 20 + (i >> 1), "K");
    put(c, 15 + i, 21 + (i >> 1), eye);
    put(c, 34 - i, 20 + (i >> 1), "K");
    put(c, 34 - i, 21 + (i >> 1), eye);
  }
  const gate = lathe(c, [[34, 5.5], [35, 6.5], [40, 6.5]], 24.5);
  gate.forEach((v, i) => v && (c.g[i] = "K"));
  for (let y = 34; y <= 40; y++) for (const x of [20, 22, 24, 27, 29]) if (at(c, x, y) === "K") put(c, x, y, "D");
  for (const [x, y] of [[21, 28], [28, 28]]) put(c, x, y, f ? eye : "K");
  rim(c);
  return rows(c);
}

function bishopBossRows(f, enraged) {
  const c = cv(50, 50);
  const m = MAT;
  paint(c, lathe(c, [[41, 17], [49, 24.4]], 24.5), m, { bands: [0.16, 0.5, 0.84] });
  paint(c, lathe(c, [[34, 5.5], [40, 10.0]], 24.5), m);
  paint(c, rect(c, 12, 32, 37, 34), m, { under: true });
  paint(c, rect(c, 15, 29, 34, 31), m, { under: true });
  // the mitre
  paint(c, lathe(c, [[4, 2.2], [9, 7.5], [16, 11.5], [24, 12.4], [28, 10.2]], 24.5), m, { bands: [0.2, 0.52, 0.84] });
  paint(c, ellipse(c, 24.5, 2.6, 3.2, 3.0), m);
  // the great diagonal slit, with a bright core while the bishop is angry
  const hot = enraged ? "C" : "E";
  line(c, 32, 8, 16, 26, "K", 4);
  line(c, 32, 9, 17, 26, hot, 2);
  if (f) line(c, 31, 12, 24, 19, "W", 1);
  // studs on the collar
  for (let x = 16; x <= 33; x += 4) put(c, x, 30, hot);
  rim(c);
  return rows(c);
}

// The Black Knight: a war horse in plate, on the same flared foot as the other
// bosses. Built from parts set by eye on the 50 x 50 grid, back to front: the
// neck in overlapping plates, the mane, the head, then a steel plate down the face.
const BK_NECK = [[26, 8], [34, 9], [40, 15], [43, 23], [42.6, 32], [40, 41], [13, 41], [17, 36.5], [21, 32], [23, 26]];
const BK_MANE = [[29, 5.5], [35, 8], [41.5, 13.5], [45, 22], [45, 31], [42, 41], [39, 41], [40, 31], [39, 23], [35.5, 15.5], [29, 11]];
const BK_HEAD = [
  [20.5, 9], [21.5, 0.5], [25.5, 6], [29.5, 1.5], [31, 9.5], // two ears
  [32.5, 16], [32, 23], [28.5, 29], [23.5, 31.6], // the round cheek
  [17.5, 31.4], [13, 33.4], [10.5, 36.4], [5.5, 36.6], [2.6, 33.6], [2.2, 29.6], // jaw, chin, blunt muzzle
  [5.5, 26], [10, 21.4], [14, 16], [17, 11.6], // nose and forehead
];
const BK_PLATE = [[17, 11.6], [21.5, 10.5], [20, 16], [15.5, 21.5], [11, 26.5], [7, 28.4], [5.5, 26], [10, 21.4], [14, 16]];
function knightBossRows(f, enraged) {
  const c = cv(50, 50);
  const m = MAT;
  const hot = enraged ? "C" : "E";
  paint(c, lathe(c, [[43, 17], [49, 24.4]], 24.5), m, { bands: [0.16, 0.5, 0.84] });
  paint(c, poly(c, BK_NECK), m, { bands: [0.22, 0.5, 0.8] });
  // the neck's plates: dark seams that sweep down towards the chest
  for (const [x0, y0, x1, y1] of [[24, 30, 39, 23], [21, 34, 40, 29], [17, 38, 40, 35]]) line(c, x0, y0, x1, y1, "K");
  paint(c, poly(c, BK_MANE), { L: "M", M: "D", D: "D", K: "K" });
  for (const [x0, y0, x1, y1] of [[34, 12, 38, 12], [37, 17, 41, 18], [39, 23, 43, 25], [40, 30, 43, 32]]) line(c, x0, y0, x1, y1, "K");
  // a dark edge behind the head lifts it off the neck
  const head = poly(c, BK_HEAD);
  for (let y = 0; y < 49; y++) for (let x = 48; x > 0; x--) if (head[y * 50 + x] && !head[y * 50 + x + 1] && at(c, x + 1, y) !== E) put(c, x + 1, y, "K");
  paint(c, head, m, { bands: [0.3, 0.72, 0.92] });
  paint(c, poly(c, BK_PLATE), { L: "R", M: "L", D: "L", K: "K" }, { bands: [0.3, 0.6, 0.86] });
  // a heavy brow over a narrow, slanted eye
  line(c, 18, 15, 26, 13, "K", 2);
  line(c, 19, 17, 25, 16, hot);
  line(c, 19, 18, 24, 17, hot);
  line(c, 20, 19, 23, 18, hot);
  put(c, f ? 20 : 22, 17, "W");
  // the cheek strap, its buckle, the nostril and the shut mouth
  line(c, 27, 19, 22, 29, "K");
  line(c, 12, 27, 23, 26, "K");
  put(c, 24, 25, hot);
  put(c, 24, 26, hot);
  line(c, 5, 30, 6, 30, "K");
  line(c, 5, 31, 7, 31, "K");
  line(c, 4, 34, 11, 33, "K");
  // three studs down the face plate, lit one after the other by the frame
  for (const [x, y] of [[17, 13], [13, 20], [9, 25]]) put(c, x, y, f ? "W" : hot);
  paint(c, rect(c, 9, 41, 42, 42), m, { under: true });
  rim(c, 40);
  return rows(c);
}

function queenBossRows(f) {
  const c = cv(50, 50);
  const m = MAT;
  const gem = f ? "C" : "E";
  paint(c, lathe(c, [[42, 17], [49, 24.4]], 24.5), m, { bands: [0.16, 0.5, 0.84] });
  paint(c, rect(c, 8, 40, 41, 41), m, { under: true });
  // the flowing body: slim waist, wide hips
  paint(c, lathe(c, [[22, 6], [26, 6.5], [32, 10], [39, 15.2]], 24.5), m, { bands: [0.18, 0.5, 0.84] });
  paint(c, rect(c, 14, 21, 35, 22), m, { under: true });
  // the crown: seven spikes, the middle one tallest
  const crown = lathe(c, [[10, 15.8], [20, 11]], 24.5);
  const tips = [[9, 6], [14.5, 4], [19.8, 2], [25, 1], [30.2, 2], [35.5, 4], [41, 6]];
  for (const [x, y] of tips) poly(c, [[x - 3.2, 11.5], [x + 3.2, 11.5], [x, y + 1]], crown);
  paint(c, crown, m, { bands: [0.2, 0.52, 0.84] });
  const balls = () => {
    for (const [x, y] of tips) rect(c, Math.floor(x) - 1, y - 1, Math.floor(x) + 1, y + 1).forEach((v, i) => v && (c.g[i] = gem));
  };
  for (const x of [15, 24, 33]) rect(c, x, 14, x + 1, 15).forEach((v, i) => v && (c.g[i] = "C"));
  // a diamond of jewels on the chest
  for (let i = 0; i < 4; i++) {
    put(c, 24 - i, 27 + i, "C");
    put(c, 25 + i, 27 + i, "C");
    put(c, 24 - i, 31 - i, "C");
    put(c, 25 + i, 31 - i, "C");
  }
  put(c, 24, 29, "W");
  put(c, 25, 29, "W");
  rim(c);
  balls();
  return rows(c);
}

function kingBossRows(f, check) {
  const c = cv(50, 50);
  const m = MAT;
  const glow = check ? (f ? "W" : "C") : "E";
  paint(c, lathe(c, [[42, 17], [49, 24.4]], 24.5), m, { bands: [0.16, 0.5, 0.84] });
  paint(c, rect(c, 8, 40, 41, 41), m, { under: true });
  paint(c, lathe(c, [[23, 7], [30, 10.5], [40, 15.6]], 24.5), m, { bands: [0.18, 0.5, 0.84] });
  paint(c, rect(c, 15, 22, 34, 23), m, { under: true });
  // the crown: a band, then a dome with a cross on top
  paint(c, lathe(c, [[17, 14.6], [21, 13.8]], 24.5), m, { bands: [0.2, 0.52, 0.84], under: true });
  paint(c, lathe(c, [[8, 4.5], [11, 9.5], [14, 12.8], [16, 14.4]], 24.5), m, { bands: [0.2, 0.52, 0.84] });
  // the cross, with a glowing seam down its middle
  paint(c, rect(c, 22, 0, 27, 9), m, { bands: [0.3, 0.6, 0.9] });
  paint(c, rect(c, 18, 2, 31, 5), m, { bands: [0.15, 0.5, 0.85] });
  rim(c);
  rect(c, 24, 1, 25, 8).forEach((v, i) => v && (c.g[i] = glow));
  rect(c, 19, 3, 30, 4).forEach((v, i) => v && (c.g[i] = glow));
  // jewels along the band
  for (let x = 12; x <= 37; x += 5) rect(c, x, 18, x + 1, 19).forEach((v, i) => v && (c.g[i] = glow));
  // a stern face: slanted brows and two eyes in the body
  const eye = check ? "W" : "E";
  for (let i = 0; i < 4; i++) {
    put(c, 19 + i, 28 - (i >> 1), "K");
    put(c, 30 - i, 28 - (i >> 1), "K");
  }
  rect(c, 20, 30, 22, 31).forEach((v, i) => v && (c.g[i] = eye));
  rect(c, 27, 30, 29, 31).forEach((v, i) => v && (c.g[i] = eye));
  return rows(c);
}


// ---------------------------------------------------------------------------
// Hand-drawn small art. Rows of characters; the palette says what each means.

// The site's crowned A (BrandMark.js) turned to fly right: the crown is the nose
// with its three points, then the small gap, then the A's body, whose two splayed
// legs trail off as the twin engines. The crown is citron, the colour of the
// player's shots and of the crown pickup: in one colour the two parts melt into a
// pincer at playing size. 18 x 13 art pixels = 36 x 26 units; the hit box is
// smaller and stays in the engine.
const SHIP = [
  "WWW...............",
  ".WWWW..........CCC",
  "..WWWWW.....CCCCC.",
  "...WWWWWWWW.CCCC..",
  "....WWWWWWW.CCC...",
  "......WWWWW.CCCCC.",
  "......WWWWW.CCCCCC",
  "......WWWWW.CCCCC.",
  "....WWWWWWW.CCC...",
  "...WWWWWWWW.CCCC..",
  "..WWWWW.....CCCCC.",
  ".WWWW..........CCC",
  "WWW...............",
];
const SHIP_PAL = { ".": null, W: COL.white, C: COL.citron };

// Engine flames, three frames, tail pointing left. 3 rows x 5 cols.
const FLAME = [
  ["....S", "..SSY", "....S"],
  ["...SS", "SSSYY", "...SS"],
  ["..SSS", ".SSYY", "..SSS"],
];
const FLAME_PAL = { ".": null, S: COL.spring, Y: COL.citron };

// Icons are one colour; the pickup and the counter paint them in their own.
export const ICONS = {
  fork: ["X...X...X", "X...X...X", "X...X...X", "XX..X..XX", ".XXXXXXX.", "....X....", "....X....", "....X....", "....X...."],
  skewer: ["......X..", ".X.X..XX.", "XXXXXXXXX", ".X.X..XX.", "......X.."],
  castle: ["X.XXX.X", "XXXXXXX", ".XXXXX.", ".XXXXX.", ".XXXXX.", ".XXXXX.", "XXXXXXX", "XXXXXXX"],
  crown: ["....X....", "X...X...X", "XX.XXX.XX", "XXXXXXXXX", "X.X.X.X.X", "XXXXXXXXX"],
};
export const KIND_COLOR = { fork: COL.yg, skewer: COL.white, castle: COL.spring, crown: COL.citron };

// Pickup token: a 13 x 13 disc, ring colour per kind, the icon inside. The
// crown is solid so it never looks like the fork, which has the same family of
// colours.
function tokenRows(kind) {
  const c = cv(15, 15);
  const outer = ellipse(c, 7, 7, 7.4, 7.4);
  const inner = ellipse(c, 7, 7, 5.6, 5.6);
  for (let i = 0; i < outer.length; i++) if (outer[i]) c.g[i] = inner[i] ? "B" : "O";
  const icon = ICONS[kind];
  const ox = Math.floor((15 - icon[0].length) / 2);
  const oy = Math.floor((15 - icon.length) / 2);
  icon.forEach((r, y) => [...r].forEach((ch, x) => ch === "X" && put(c, ox + x, oy + y, kind === "crown" ? "I" : "X")));
  return rows(c);
}
const tokenPal = (kind) => {
  const col = KIND_COLOR[kind];
  return { ".": null, O: col, B: kind === "crown" ? col : "#07130e", X: col, I: COL.ink };
};

// The castle's shield: a rook-shaped cage round the ship. Only an outline and
// a see-through weave, so the ship and the shots stay readable behind it.
function shieldRows() {
  const w = 25;
  const h = 27;
  const c = cv(w, h);
  const body = mk(c);
  rect(c, 0, 5, 24, 6, body);
  rect(c, 3, 7, 21, 20, body);
  rect(c, 0, 21, 24, 26, body);
  for (const x0 of [0, 10, 20]) rect(c, x0, 0, x0 + 4, 4, body);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!body[y * w + x]) continue;
      const edge = !body[y * w + x - 1] || !body[y * w + x + 1] || (y > 0 && !body[(y - 1) * w + x]) || (y < h - 1 && !body[(y + 1) * w + x]) || x === 0 || x === w - 1 || y === 0 || y === h - 1;
      c.g[y * w + x] = edge ? "W" : (x + y) % 2 ? "S" : "F";
    }
  return rows(c);
}
const SHIELD_PAL = { ".": null, W: "rgba(231,233,236,0.95)", S: "rgba(87,193,34,0.34)", F: "rgba(87,193,34,0.10)" };

// Explosion shards: small chess-shaped fragments. 3 or 4 art pixels wide.
export const FRAG_ROWS = {
  pawn: [".R.", "RMR", ".M.", "DDD"],
  knight: ["..R.", ".RMM", "RMMD", ".DDD"],
  bishop: [".R.", "RMD", "RMD", ".D."],
  rook: ["R.RR", "RMMD", "KDDK"],
  queen: ["R.R.R", "RMMMD", ".DDD."],
  king: [".R.", "RRR", ".M.", ".D."],
  shard: ["RM", "MD"],
  a: ["W.", "WW", "wW"], // a splinter of the ship
};
const FRAG_PAL = { ...GREEN, w: "#aab1ba" };

// ---------------------------------------------------------------------------
// The catalogue of pieces.

export const PIECE_DEFS = {
  pawn: { frames: (f) => pawnRows(f, false), pal: GREEN },
  guard: { frames: (f) => pawnRows(f, true), pal: GUARD },
  knight: { frames: knightRows, pal: GREEN },
  bishop: { frames: bishopRows, pal: GREEN },
  rook: { frames: rookRows, pal: GREEN },
  queen: { frames: queenRows, pal: GREEN },
  tower: { frames: (f) => towerRows(f, false), pal: STONE },
  towerHot: { frames: (f) => towerRows(f, true), pal: STONE },
  bishopBoss: { frames: (f) => bishopBossRows(f, false), pal: STONE },
  bishopBossHot: { frames: (f) => bishopBossRows(f, true), pal: STONE },
  knightBoss: { frames: (f) => knightBossRows(f, false), pal: NIGHT },
  knightBossHot: { frames: (f) => knightBossRows(f, true), pal: NIGHT },
  queenBoss: { frames: queenBossRows, pal: ROYAL },
  kingBoss: { frames: (f) => kingBossRows(f, false), pal: ROYAL },
  kingCheck: { frames: (f) => kingBossRows(f, true), pal: ROYAL },
};

// Hand-drawn art that sheets and the baker read.
export const ART = {
  ship: { rows: SHIP, pal: SHIP_PAL },
  flame0: { rows: FLAME[0], pal: FLAME_PAL },
  flame1: { rows: FLAME[1], pal: FLAME_PAL },
  flame2: { rows: FLAME[2], pal: FLAME_PAL },
  fork: { rows: ["CC.....", ".CCC...", "..CCCW.", "...CCCW", "..CCCW.", ".CCC...", "CC....."], pal: { ".": null, C: COL.citron, W: "#fbffc9" } },
  heavyShot: {
    rows: ["..RRRRR..", ".RRDDDRR.", "RRDRRRDRR", "RDRRWRRDR", "RDRWWWRDR", "RDRRWRRDR", "RRDRRRDRR", ".RRDDDRR.", "..RRRRR.."],
    pal: { ".": null, R: COL.red, D: "#8f1f26", W: "#ffe4e4" },
  },
  shield: { rows: shieldRows(), pal: SHIELD_PAL },
  tokenFork: { rows: tokenRows("fork"), pal: tokenPal("fork") },
  tokenSkewer: { rows: tokenRows("skewer"), pal: tokenPal("skewer") },
  tokenCastle: { rows: tokenRows("castle"), pal: tokenPal("castle") },
  tokenCrown: { rows: tokenRows("crown"), pal: tokenPal("crown") },
};

// ---------------------------------------------------------------------------
// Baking: rows + palette -> an offscreen canvas at the device scale.

function makeCanvas(w, h) {
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  return new OffscreenCanvas(w, h);
}

// Each art pixel covers the device pixels from round(i * step) to
// round((i + 1) * step), so there are no gaps and no drift at any scale.
export function bake(rowsIn, pal, scale, px = PX) {
  const cols = rowsIn[0].length;
  const n = rowsIn.length;
  const step = px * scale;
  const c = makeCanvas(Math.max(1, Math.round(cols * step)), Math.max(1, Math.round(n * step)));
  const g = c.getContext("2d");
  for (let y = 0; y < n; y++) {
    const y0 = Math.round(y * step);
    const y1 = Math.max(y0 + 1, Math.round((y + 1) * step));
    for (let x = 0; x < cols; x++) {
      const col = pal[rowsIn[y][x]];
      if (!col) continue;
      const x0 = Math.round(x * step);
      g.fillStyle = col;
      g.fillRect(x0, y0, Math.max(1, Math.round((x + 1) * step) - x0), y1 - y0);
    }
  }
  return { c, w: c.width / scale, h: c.height / scale };
}

// A one-colour copy of the same silhouette: the hit flash and the warning glow.
export function silhouette(spr, color = "#ffffff") {
  const c = makeCanvas(spr.c.width, spr.c.height);
  const g = c.getContext("2d");
  g.drawImage(spr.c, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return { c, w: spr.w, h: spr.h };
}

// The silhouette grown by one art pixel on every side: drawn behind the sprite it
// is an outline, which holds up at phone size where a soft glow is lost.
export function outline(spr, color, scale, px = PX) {
  const d = Math.max(1, Math.round(px * scale));
  const one = silhouette(spr, color).c;
  const c = makeCanvas(one.width + d * 2, one.height + d * 2);
  const g = c.getContext("2d");
  for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(one, x * d, y * d);
  return { c, w: c.width / scale, h: c.height / scale };
}

// The sprite turned by an angle, baked once: a rotated drawImage every frame
// is far dearer than a plain one, and the fork's shots only fly in a few directions.
export function rotated(spr, angle, scale) {
  const d = Math.ceil(Math.hypot(spr.c.width, spr.c.height)) + 2;
  const c = makeCanvas(d, d);
  const g = c.getContext("2d");
  g.translate(d / 2, d / 2);
  g.rotate(angle);
  g.drawImage(spr.c, -spr.c.width / 2, -spr.c.height / 2);
  return { c, w: d / scale, h: d / scale };
}

// A pixel-font string as two sprites: the colour and an ink shadow.
function bakeText(str, color, scale) {
  const gap = 1;
  const cols = [...str].reduce((n, ch) => n + FONT[ch][0].length + gap, 0) - gap;
  const grid = Array.from({ length: 5 }, () => Array(cols).fill("."));
  let x0 = 0;
  for (const ch of str) {
    FONT[ch].forEach((r, y) => [...r].forEach((v, x) => v === "X" && (grid[y][x0 + x] = "X")));
    x0 += FONT[ch][0].length + gap;
  }
  const rowsOut = grid.map((r) => r.join(""));
  const fill = bake(rowsOut, { ".": null, X: color }, scale);
  const shadow = bake(rowsOut, { ".": null, X: COL.ink }, scale);
  // the shadow and the letters in one picture: a score costs one draw, not two
  const off = Math.round(2 * scale);
  const c = makeCanvas(fill.c.width + off, fill.c.height + off);
  const g = c.getContext("2d");
  g.drawImage(shadow.c, off, off);
  g.drawImage(fill.c, 0, 0);
  return { fill, both: { c, w: c.width / scale, h: c.height / scale } };
}

function bakeGlow(radius, rgb, scale) {
  const size = Math.max(2, Math.round(radius * 2 * scale));
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${rgb},0.55)`);
  grad.addColorStop(0.45, `rgba(${rgb},0.22)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return { c, w: size / scale, h: size / scale };
}

// The faint board: two columns by one column of squares, tall enough for the
// whole field, tiled sideways as it scrolls. Light squares are a hair brighter.
function bakeChecker(scale) {
  const sqd = (n) => Math.round(n * SQ * scale);
  const c = makeCanvas(sqd(2), sqd(8));
  const g = c.getContext("2d");
  g.fillStyle = "rgba(231,233,236,0.024)";
  for (let r = 0; r < 8; r++) {
    const col = r % 2;
    g.fillRect(sqd(col), sqd(r), sqd(col + 1) - sqd(col), sqd(r + 1) - sqd(r));
  }
  return { c, w: SQ * 2, h: SQ * 8 };
}

// Warning hatch for a lane: diagonal stripes, one square tall and wide.
function bakeHatch(scale) {
  const size = Math.round(SQ * scale);
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  g.strokeStyle = COL.white;
  g.lineWidth = Math.max(1, Math.round(2.4 * scale));
  g.beginPath();
  for (let k = -2; k < 4; k++) {
    g.moveTo(k * size * 0.5, size);
    g.lineTo(k * size * 0.5 + size, 0);
  }
  g.stroke();
  return { c, w: SQ, h: SQ };
}

const cache = { key: null, set: null };

// Everything drawable at one device scale (device pixels per field unit).
export function getSprites(scale) {
  const key = Math.round(scale * 100);
  if (cache.key === key) return cache.set;
  const s = scale;
  const pieces = {};
  // Each piece is baked the first time it is drawn, so the first frame of a
  // game does not pay for the five bosses it may never reach.
  for (const [name, d] of Object.entries(PIECE_DEFS)) {
    Object.defineProperty(pieces, name, {
      enumerable: true,
      configurable: true,
      get() {
        const frames = [0, 1].map((f) => bake(d.frames(f), d.pal, s));
        const made = { frames, flash: frames.map((f) => silhouette(f)), glow: frames.map((f) => silhouette(f, "#f3ffd0")) };
        Object.defineProperty(pieces, name, { value: made, enumerable: true });
        return made;
      },
    });
  }
  const art = {};
  for (const [name, d] of Object.entries(ART)) art[name] = bake(d.rows, d.pal, s);
  const frags = {};
  for (const [name, r] of Object.entries(FRAG_ROWS)) frags[name] = bake(r, FRAG_PAL, s);
  const icons = {};
  for (const [kind, r] of Object.entries(ICONS)) icons[kind] = bake(r, { ".": null, X: KIND_COLOR[kind] }, s);
  const text = {};
  const word = (str, color) => {
    const k = str + color;
    return (text[k] = text[k] || bakeText(str, color, s));
  };
  const set = {
    scale,
    pieces,
    art,
    frags,
    icons,
    word,
    forkTurned: new Array(16).fill(null),
    fragTurned: {}, // name -> 16 headings, baked the first time a shard of that kind spins
    // Glows are baked at the size they are drawn, so every draw is one-to-one:
    // a scaled, blended draw of a big picture is the dearest thing in a frame.
    glow: {
      spring: bakeGlow(34, "87,193,34", s),
      citron: bakeGlow(34, "233,245,43", s),
      white: bakeGlow(34, "231,233,236", s),
      promoted: bakeGlow(44, "233,245,43", s),
      halo: bakeGlow(92, "233,245,43", s),
      haloWhite: bakeGlow(60, "231,233,236", s),
    },
    checker: bakeChecker(s),
    hatch: bakeHatch(s),
  };
  cache.key = key;
  cache.set = set;
  return set;
}

// A tiny 5-pixel font for floating scores and the special's box. The heart is a
// life, as in the score line above the board.
export const FONT = {
  0: ["XXX", "X.X", "X.X", "X.X", "XXX"],
  1: [".X.", "XX.", ".X.", ".X.", "XXX"],
  2: ["XXX", "..X", "XXX", "X..", "XXX"],
  3: ["XXX", "..X", "XXX", "..X", "XXX"],
  4: ["X.X", "X.X", "XXX", "..X", "..X"],
  5: ["XXX", "X..", "XXX", "..X", "XXX"],
  6: ["XXX", "X..", "XXX", "X.X", "XXX"],
  7: ["XXX", "..X", "..X", ".X.", ".X."],
  8: ["XXX", "X.X", "XXX", "X.X", "XXX"],
  9: ["XXX", "X.X", "XXX", "..X", "XXX"],
  "+": ["...", ".X.", "XXX", ".X.", "..."],
  x: ["...", "X.X", ".X.", "X.X", "..."],
  H: ["X.X", "X.X", "XXX", "X.X", "X.X"],
  O: ["XXX", "X.X", "X.X", "X.X", "XXX"],
  L: ["X..", "X..", "X..", "X..", "XXX"],
  D: ["XX.", "X.X", "X.X", "X.X", "XX."],
  "\u2665": [".X.X.", "XXXXX", "XXXXX", ".XXX.", "..X.."],
};
