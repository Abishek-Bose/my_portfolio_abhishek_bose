// King's Gambit: where the score line, the board and the touch pads go. The game
// and the placeholder shown while it loads (src/app/play/page.js) both use these,
// so the page does not jump when one replaces the other.
import { W, H } from "./config.js";

// Held sideways, the board's width (--bw) is the largest that fits both the
// height below the navbar and the width left beside the d-pad and the two
// buttons (--side). The side columns are 1fr with a minimum, so the board sits in
// the middle of the screen whenever there is room, and shifts only when tight.
export const FRAME =
  "flex flex-col items-center gap-6 w-full max-w-[500px] touch-wide:grid touch-wide:max-w-none touch-wide:grid-cols-[minmax(10rem,1fr)_var(--bw)_minmax(5rem,1fr)] touch-wide:md:grid-cols-[minmax(11.5rem,1fr)_var(--bw)_minmax(6rem,1fr)] touch-wide:gap-x-4 touch-wide:gap-y-3 touch-wide:[--side:20rem] touch-wide:md:[--side:25.5rem] touch-wide:[--bw:min(500px,calc((100svh-7.5rem)*1.5625),calc(100vw-var(--side)))]";

// One line at a fixed height, even with five hearts and a five-figure score over
// the narrowest board: a second line would push the board down in mid-game.
export const SCORE_LINE =
  "w-full h-5 flex items-center justify-between gap-2 whitespace-nowrap text-sm max-[23rem]:text-xs touch-wide:text-xs touch-wide:md:text-sm touch-wide:col-start-2 touch-wide:row-start-1";

export const BOARD =
  "relative w-full rounded-lg overflow-hidden border border-border select-none touch-wide:col-start-2 touch-wide:row-start-2";
export const BOARD_SIZE = { maxWidth: W, aspectRatio: `${W} / ${H}` };

// The pads are one set, moved beside the board by CSS when the screen is wide and
// sideways.
export const PADS = "hidden touch-ui:flex touch-wide:contents w-full items-end justify-between";
export const DPAD_PLACE =
  "touch-wide:col-start-1 touch-wide:row-start-2 touch-wide:self-center touch-wide:justify-self-end";
// The d-pad's own height (GamePad.js), for the placeholder.
export const DPAD_HEIGHT = "h-40 md:h-[11.5rem]";
