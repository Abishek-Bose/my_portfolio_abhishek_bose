// Getting back to the top of the page: the [↑ TOP] button in the fixed corner,
// the footer's [↑ BACK TO TOP] button, and where a refreshed page starts.

// Moves the page to the top: a glide, or a jump for people who ask for reduced
// motion. Focus then moves to the first link in the top bar, so a keyboard user
// carries on from the top of the page rather than from the button they pressed.
export function scrollToTop() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, left: 0, behavior: reduce ? "instant" : "smooth" });
  document.querySelector("nav a")?.focus({ preventScroll: true });
}

// The corner's [↑ TOP] shows once the page has scrolled this many screen
// heights. Where the hero's links reach the corner (phones, short screens), the
// whole corner waits for the same distance.
export const BACK_TO_TOP_AFTER_SCREENS = 1;

// The accessible name for both controls. Their visible text is bracket art
// ("[↑ TOP]"), which a screen reader would read out symbol by symbol.
export const BACK_TO_TOP_LABEL = "Back to top";

// Inlined into <head> by the root layout, so it runs while the page is still
// being parsed, before the first paint.
// - A refresh always starts at the top, so the hero reveal is seen.
// - Opening a link with a #section (such as /#contact) still lands on it.
// - Back and Forward still return to where the visitor was.
// Setting scrollRestoration to "manual" is not enough on its own: Chrome still
// restores the old position on a refresh, as soon as the page is tall enough
// (after DOMContentLoaded, often after hydration). So until the page has
// loaded, any scroll the visitor did not start is sent straight back to the
// top, inside the same frame, so the old position is never painted. Once the
// visitor scrolls, taps or presses a key, the page is left alone.
// Restoration is switched off only for this load and handed back just after
// it, so Back/Forward between the site's pages keeps working. One known gap,
// accepted on purpose: if the visitor moves to another page of the site before
// this load finishes, the page they left keeps "manual" (a new history entry
// copies the mode of the one it leaves), so Back to it stays at the offset of
// the page they come back from. Handing it "auto" on that navigation was tried
// and is worse: Chrome has not yet saved a position for that entry, so Back
// would jump to the spot from before the refresh.
export const START_AT_TOP_SCRIPT = `(function () {
  try {
    var entry = performance.getEntriesByType("navigation")[0];
    var type = entry ? entry.type : "navigate";
    if (type === "back_forward") return;
    if (type !== "reload" && location.hash) return;
    var h = window.history;
    if (h && "scrollRestoration" in h) h.scrollRestoration = "manual";
    var moved = false;
    var mark = function () { moved = true; };
    ["wheel", "touchstart", "pointerdown", "keydown"].forEach(function (name) {
      addEventListener(name, mark, { passive: true, once: true });
    });
    var toTop = function () {
      if (!moved && window.scrollY !== 0) {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      }
    };
    toTop();
    addEventListener("scroll", toTop, { passive: true });
    addEventListener("DOMContentLoaded", toTop, { once: true });
    addEventListener("load", function () {
      toTop();
      setTimeout(function () {
        removeEventListener("scroll", toTop);
        if (h && "scrollRestoration" in h) h.scrollRestoration = "auto";
      }, 0);
    }, { once: true });
  } catch (e) {}
})();`;
