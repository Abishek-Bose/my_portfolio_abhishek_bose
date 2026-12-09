// Start times, in seconds after the first paint, for the hero's type reveal.
// The motion itself is CSS (.reveal-rise, .reveal-letter and .reveal-fade in
// src/app/globals.css), so it runs before hydration. These numbers only
// stagger it.
export const HERO_REVEAL = {
  greeting: 0.1, // "Hi, I'm"
  letters: 0.2, // first letter of the name
  letterStep: 0.06, // each following letter
  meta: 0.55, // the small uppercase title / availability line
  metaStep: 0.06, // second item on that line
  tagline: 0.65, // first word of the tagline
  wordStep: 0.03, // each following word
  actions: 1.1, // the bracket links, left column
  actionsStep: 0.08, // the right column's link
};

// Inline style for one element. Fixed to two decimals so the server and the
// browser write the same string and hydration never sees a mismatch.
export function revealDelay(seconds) {
  return { animationDelay: `${seconds.toFixed(2)}s` };
}
