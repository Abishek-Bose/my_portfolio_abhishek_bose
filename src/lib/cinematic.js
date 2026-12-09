// Cinematic entry motion shared by the Services and Portfolio cards: long,
// soft landings from a direction, so each card arrives like a cut in a film
// rather than popping in. The cinematic* helpers return plain framer-motion
// props (initial / whileInView / transition) and take `reduced` so people who
// ask for less motion get a short fade instead. toVariants() turns those props
// into hidden/shown variants for elements driven by a still ancestor, and
// useCinematicSetup() gives the `reduced` flag and the remount key to use.

import { useMediaQuery } from "@/lib/useMediaQuery";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

// framer-motion reads `initial` only when an element mounts, and on a fresh
// load that is the hydration render, where the reduced-motion query still
// gives its server answer (full motion). Put `mountKey` in each animated
// card's key: it changes once the real answer is known, so the card remounts
// with the right starting state (opacity 0 either way, so unseen).
// framer-motion's useReducedMotion() is not used because it already gives the
// client answer while hydrating, which mismatches the server HTML and leaves
// the full-motion starting transform, blur and clip-path stuck on the card.
// Phones get the same motion as desktop, so screen size plays no part.
export function useCinematicSetup() {
  const reduced = useMediaQuery(REDUCED_MOTION_QUERY);
  return { reduced, mountKey: String(reduced) };
}

// The same motion as framer-motion variants ("hidden" -> "shown"), for an
// element that should play when an ancestor comes into view rather than when
// it does itself. Its own box is a poor trigger when it starts fully clipped
// (a wiped frame never counts as in view) or pushed far to the side (on a
// small phone a card can start almost wholly off screen and so never count
// as in view either).
export function toVariants({ initial, whileInView, transition }) {
  return { hidden: initial, shown: { ...whileInView, transition } };
}

// Expo-out: a quick start and a long, gentle settle.
export const CINEMATIC_EASE = [0.16, 1, 0.3, 1];

// Services alternate sides; portfolio cards cycle through all four.
export const SERVICE_DIRECTIONS = ["left", "right"];
export const PROJECT_DIRECTIONS = ["top", "bottom", "left", "right"];

export function directionAt(list, index) {
  return list[index % list.length];
}

const VECTORS = {
  left: [-1, 0],
  right: [1, 0],
  top: [0, -1],
  bottom: [0, 1],
};

const FADE_ONLY = (delay) => ({
  initial: { opacity: 0 },
  whileInView: { opacity: 1 },
  transition: { duration: 0.4, delay },
});

// The card itself: travels in from `from`, sharpening out of a blur. Pass
// blur: 0 for image-heavy cards: blurring a large image is costly on phones,
// so the filter is then left out entirely.
export function cinematicEntry(
  from,
  { distance = 140, delay = 0, duration = 1.2, blur = 10, reduced = false } = {}
) {
  if (reduced) return FADE_ONLY(delay);
  const [vx, vy] = VECTORS[from];
  const blurred = blur > 0;
  return {
    initial: {
      opacity: 0,
      x: vx * distance,
      y: vy * distance,
      scale: 0.96,
      ...(blurred && { filter: `blur(${blur}px)` }),
    },
    whileInView: {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      ...(blurred && { filter: "blur(0px)" }),
    },
    transition: { duration, delay, ease: CINEMATIC_EASE },
  };
}

// A curtain over a frame (e.g. a project screenshot) that opens from the side
// the card enters from.
const HIDDEN_FROM = {
  left: "inset(0% 100% 0% 0%)",
  right: "inset(0% 0% 0% 100%)",
  top: "inset(0% 0% 100% 0%)",
  bottom: "inset(100% 0% 0% 0%)",
};

export function cinematicWipe(
  from,
  { delay = 0.15, duration = 1.3, reduced = false } = {}
) {
  if (reduced) return FADE_ONLY(delay);
  return {
    initial: { clipPath: HIDDEN_FROM[from] },
    whileInView: { clipPath: "inset(0% 0% 0% 0%)" },
    transition: { duration, delay, ease: CINEMATIC_EASE },
  };
}

// A slow push-in that settles, for the image inside a wiped frame.
export function cinematicSettle({
  from = 1.15,
  delay = 0.15,
  duration = 1.8,
  reduced = false,
} = {}) {
  if (reduced) return FADE_ONLY(delay);
  return {
    initial: { scale: from },
    whileInView: { scale: 1 },
    transition: { duration, delay, ease: CINEMATIC_EASE },
  };
}

// Content inside a card (number, title, text) that trails the card slightly
// from the same side, so the shot reads in layers.
export function cinematicLayer(
  from,
  { distance = 40, delay = 0.25, duration = 1.1, reduced = false } = {}
) {
  if (reduced) return FADE_ONLY(delay);
  const [vx, vy] = VECTORS[from];
  return {
    initial: { opacity: 0, x: vx * distance, y: vy * distance },
    whileInView: { opacity: 1, x: 0, y: 0 },
    transition: { duration, delay, ease: CINEMATIC_EASE },
  };
}
