// The chess pieces, drawn here from plain geometry (circles, curves and
// straight cuts) in the house style of KingMark: flat, two tones, the light
// falling from the right so the left part of each piece is in shade.
//
// All 12 pieces live in one hidden sprite that the game renders once; each
// piece on the board is then a tiny <use>, instead of 40 copies of the same
// paths and clip masks.

// Every piece stands on the same collar and foot, which is what makes the six
// read as one family.
const FOOT = (
  <>
    <rect x="27" y="76" width="46" height="7.5" rx="1.5" />
    <rect x="17" y="83" width="66" height="10" rx="2" />
  </>
);

// Each piece: the filled shapes, and the cut lines and dots drawn on top in the
// contrasting colour so the shapes inside a silhouette can be told apart.
const SHAPES = {
  p: {
    fill: (
      <>
        <circle cx="50" cy="31" r="11.5" />
        <rect x="37" y="41" width="26" height="6" rx="2" />
        <path d="M40 45 H60 C61 58 66 68 70 78 H30 C34 68 39 58 40 45 Z" />
        {FOOT}
      </>
    ),
    cuts: () => null,
  },
  r: {
    fill: (
      <>
        <rect x="23" y="12" width="14" height="16" />
        <rect x="43" y="12" width="14" height="16" />
        <rect x="63" y="12" width="14" height="16" />
        <rect x="23" y="25" width="54" height="8" />
        <path d="M31 30 H69 L67 68 H33 Z" />
        <rect x="26" y="66" width="48" height="11" rx="2" />
        {FOOT}
      </>
    ),
    cuts: () => <path d="M33 47 H67" />,
  },
  n: {
    fill: (
      <>
        <path d="M24 77 C24 68 30 61 38 55 C32 56 26 58 20 58 C14 58 11 53 12 48 C13 43 19 39 25 34 L33 22 L36 11 L44 19 C60 20 76 34 77 56 C78 66 76 72 76 77 Z" />
        {FOOT}
      </>
    ),
    cuts: (tone) => (
      <>
        <path d="M47 29 C60 35 67 46 68 62" />
        <circle cx="30" cy="38" r="2.6" fill={tone.cut} stroke="none" />
        <circle cx="16" cy="49" r="1.8" fill={tone.cut} stroke="none" />
      </>
    ),
  },
  b: {
    fill: (
      <>
        <circle cx="50" cy="12" r="5.5" />
        <path d="M50 17 C64 28 68 40 64 52 C62 58 56 60 50 60 C44 60 38 58 36 52 C32 40 36 28 50 17 Z" />
        <rect x="35" y="58" width="30" height="6" rx="2" />
        <path d="M42 63 H58 C58 69 62 73 68 77 H32 C38 73 42 69 42 63 Z" />
        {FOOT}
      </>
    ),
    cuts: () => <path d="M48 31 L58 44" />,
  },
  q: {
    fill: (
      <>
        <circle cx="16" cy="32" r="5.5" />
        <circle cx="33" cy="25" r="5.5" />
        <circle cx="50" cy="18" r="5.5" />
        <circle cx="67" cy="25" r="5.5" />
        <circle cx="84" cy="32" r="5.5" />
        <path d="M16 34 L27 62 L33 28 L42 60 L50 22 L58 60 L67 28 L73 62 L84 34 L76 72 C74 76 64 77 50 77 C36 77 26 76 24 72 Z" />
        {FOOT}
      </>
    ),
    cuts: () => <path d="M29 66 H71" />,
  },
  k: {
    fill: (
      <>
        <rect x="45" y="4" width="10" height="27" />
        <rect x="36" y="11" width="28" height="9" />
        <path d="M50 30 C67 30 78 48 75 77 H25 C22 48 33 30 50 30 Z" />
        {FOOT}
      </>
    ),
    cuts: () => <path d="M30 60 H70" />,
  },
};

// Lit side, shaded side, the outline that lifts the piece off either square
// colour, and the colour of the cuts. White pieces get a dark outline and black
// pieces a light one, so both read on the pale and the dark squares.
const TONES = {
  w: { lit: "#eef1ea", shade: "#a6ada4", rim: "#060609", cut: "#2b302c" },
  b: { lit: "#23252f", shade: "#0b0b11", rim: "#c3c9bf", cut: "#c3c9bf" },
};

// Where the light edge begins: left of it is in shade. The shade runs a hair
// under the lit part so no seam of outline colour shows between them.
const SHADE_EDGE = 42;
const RIM_WIDTH = 5;

export const PIECE_NAMES = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

// The sprite. Render it once, anywhere in the page, before any <Piece>.
export function PieceSprite() {
  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
      style={{ position: "absolute" }}
    >
      <defs>
        <clipPath id="chess-clip-shade">
          <rect x="0" y="0" width={SHADE_EDGE + 1} height="100" />
        </clipPath>
        <clipPath id="chess-clip-lit">
          <rect x={SHADE_EDGE} y="0" width={100 - SHADE_EDGE} height="100" />
        </clipPath>
        {["w", "b"].map((side) =>
          Object.keys(SHAPES).map((type) => {
            const tone = TONES[side];
            const { fill, cuts } = SHAPES[type];
            return (
              <symbol key={side + type} id={`chess-${side}${type}`} viewBox="0 0 100 100">
                {/* The outline is the same shapes drawn fat underneath, so it
                    traces the whole silhouette once, not every part of it. */}
                <g
                  fill={tone.rim}
                  stroke={tone.rim}
                  strokeWidth={RIM_WIDTH}
                  strokeLinejoin="round"
                >
                  {fill}
                </g>
                <g clipPath="url(#chess-clip-shade)" fill={tone.shade}>
                  {fill}
                </g>
                <g clipPath="url(#chess-clip-lit)" fill={tone.lit}>
                  {fill}
                </g>
                <g
                  fill="none"
                  stroke={tone.cut}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                >
                  {cuts(tone)}
                </g>
              </symbol>
            );
          })
        )}
      </defs>
    </svg>
  );
}

// One piece. side is "w" or "b", type is "pnbrqk". It fills its box, so size it
// with className.
export function Piece({ side, type, className = "" }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <use href={`#chess-${side}${type}`} />
    </svg>
  );
}
