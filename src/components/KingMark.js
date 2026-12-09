import { useId } from "react";

// The king piece drawn twice, once per side of the light.
const PIECE = (
  <>
    <rect x="44" y="1" width="12" height="25" />
    <rect x="35" y="8" width="30" height="10" />
    <path d="M25 58 C23 43 35 29 50 29 C65 29 77 43 75 58 Z" />
    <rect x="20" y="60.5" width="60" height="8.5" />
    <path d="M33 71.5 H67 C65 86 68 99 77 110 H23 C32 99 35 86 33 71.5 Z" />
    <rect x="15" y="112.5" width="70" height="8.5" />
    <rect x="8" y="123.5" width="84" height="15.5" />
  </>
);

// Where the light falls: the left part of the piece is in shade.
const SHADE_EDGE = 40;

// A chess king in flat two tones: the lit side in the text colour and the
// shaded side in the same colour, fainter. It takes its colour from the text
// it sits in. Decorative, so it is hidden from screen readers; size it with
// className (height in em, width auto).
export default function KingMark({ className = "" }) {
  // useId's characters are not all valid in a url(#...) reference.
  const id = `king-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      viewBox="0 0 100 140"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={`${id}-shade`}>
          <rect x="0" y="0" width={SHADE_EDGE} height="140" />
        </clipPath>
        <clipPath id={`${id}-lit`}>
          <rect x={SHADE_EDGE} y="0" width={100 - SHADE_EDGE} height="140" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-shade)`} fill="currentColor" fillOpacity="0.42">
        {PIECE}
      </g>
      <g clipPath={`url(#${id}-lit)`} fill="currentColor">
        {PIECE}
      </g>
    </svg>
  );
}
