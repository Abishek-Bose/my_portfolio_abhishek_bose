"use client";

import { useEffect, useRef } from "react";
import { HERO_REVEAL, revealDelay } from "@/lib/heroReveal";

// Font-size budget per letter, in em. Measured in Chrome on Roboto Flex caps
// ("ABISHEK"): ~0.50em per letter at rest, ~0.59em at the widest state the
// cursor can reach and ~0.61em at the reduced-motion static setting. 0.63em
// per letter keeps every state inside the width while the rest state fills
// ~79% of it (justify-between spreads the slack). Fit depends on which letters
// the word has, not just how many: re-measure if the name changes, since wide
// letters such as M or W may need a bigger budget.
const CHAR_WIDTH_EM = 0.63;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

const variation = (w, d, s) => `"wght" ${w}, "wdth" ${d}, "slnt" ${s}`;
// Identical on server and client, so hydration never mismatches.
const REST = variation(150, 40, 0);
// Extra bold and wide: what each letter lands at during the intro reveal (see
// .reveal-letter in globals.css). Same axis order as variation(), so it can
// ease into the live inline value. Measured in headless Chrome with every
// letter held at it at once: the letters fill 95% of the h1 at any width
// (rest: 79%), leaving gaps of 9.6px at 1536 and 2.2px at 320, with no
// overflow. (900, 80) and anything wider crowd the letters at 320px.
const PUNCH = variation(800, 80, 0);
// The static setting for reduced motion. Also passed to CSS as --still, so it
// shows from the first paint rather than only after hydration.
const STILL = variation(700, 100, 0);
// Once the cursor loop starts, its pressure eases in over this many ms of
// frames, so the name swells out of the rest weight the reveal leaves it at
// instead of jumping. On phones that start often comes well after the reveal
// ends.
const PRESSURE_RAMP_MS = 600;
// The automatic wave: a virtual cursor sweeping left <-> right, one round
// trip in this many ms.
const SWEEP_MS = 7000;
// A mouse takes over from the automatic wave as it nears the name: fully once
// it is over the name's box, not at all from this share of the name's width
// away, and blended smoothly in between, so moving back and forth across the
// edge never makes the letters lurch. Kept inside the 48px column gap beside
// the hero portrait (~46px at 1536 wide, less on smaller screens): a mouse
// over the portrait, which turns to follow it, leaves the name to the wave,
// since following a far-off mouse would leave most letters at rest.
const MOUSE_ZONE = 0.07;
// How fast, per frame, the mouse's share of the target eases toward what its
// distance asks for. With the cursor smoothing on top, a hand-over across the
// whole name settles in about half a second, either way.
const FOLLOW_EASE = 0.1;

export default function TextPressure({ text, className = "", reveal = false }) {
  const rootRef = useRef(null);
  const spanRefs = useRef([]);
  const chars = text.split("");
  // Fitted in CSS against the wrapper's width (container query units), so the
  // server HTML is already the right size: no measure-then-jump on load and
  // no dependency on when the web font arrives.
  const fontSize = `calc(100cqw / ${(Math.max(chars.length, 1) * CHAR_WIDTH_EM).toFixed(3)})`;

  // Cursor-distance driven variable-font settings, written straight to the DOM.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const spans = spanRefs.current.filter(Boolean);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const span of spans) {
        span.style.fontVariationSettings = STILL;
      }
      return;
    }

    const initialRect = root.getBoundingClientRect();
    const target = {
      x: initialRect.left + initialRect.width / 2,
      y: initialRect.top + initialRect.height / 2,
    };
    const smooth = { ...target };
    // The last mouse (or hovering pen) position, or null when there is none to
    // follow: before it first moves, after it leaves the window, and always on
    // touch-only screens, since touch moves are ignored. Listening on every
    // device, rather than only where the primary pointer is fine, lets a
    // tablet with a trackpad or mouse follow it too.
    let mouse = null;
    // The last position the mouse had, kept while its share fades out.
    let held = null;
    // The mouse's current share of the target, 0 to 1 (see the frame loop).
    let follow = 0;
    let raf = 0;
    let visible = true;
    let start = 0;
    let last = 0;
    let rampT = 0;

    const onMove = (e) => {
      // A finger on a touch laptop is not a hover; leave it to the sweep.
      if (e.pointerType === "touch") return;
      mouse = { x: e.clientX, y: e.clientY };
    };
    const onOut = (e) => {
      if (!e.relatedTarget) mouse = null;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerout", onOut, { passive: true });

    const frame = (now) => {
      raf = 0;
      if (!visible) return;
      // Advance the ramp by this frame's step, capped, so a long task on the
      // main thread (such as hydration) cannot use it up unseen.
      if (last) rampT = Math.min(1, rampT + Math.min(now - last, 50) / PRESSURE_RAMP_MS);
      last = now;
      const ramp = smoothstep(rampT);
      const rect = root.getBoundingClientRect();
      // The automatic wave: a virtual cursor sweeping along the name.
      if (!start) start = now;
      const phase = Math.sin(((now - start) / SWEEP_MS) * Math.PI * 2);
      const sweepX = rect.left + rect.width * (0.5 + 0.5 * phase);
      const sweepY = rect.top + rect.height / 2;
      // How far the mouse should take over, from 0 (none, or out of reach)
      // to 1 (over the name): a continuous function of its distance to the
      // name's box, so a small move near the edge is a small change.
      let want = 0;
      if (mouse) {
        held = mouse;
        const away = Math.hypot(
          mouse.x - clamp(mouse.x, rect.left, rect.right),
          mouse.y - clamp(mouse.y, rect.top, rect.bottom)
        );
        const zone = rect.width * MOUSE_ZONE || 1;
        want = 1 - smoothstep(clamp(away / zone, 0, 1));
      }
      // The share itself eases too: crossing the narrow zone moves the target
      // all the way between the wave and the mouse, so a mouse darting in and
      // out would otherwise swing the letters each time.
      follow = lerp(follow, want, FOLLOW_EASE);
      target.x = lerp(sweepX, held ? held.x : sweepX, follow);
      target.y = lerp(sweepY, held ? held.y : sweepY, follow);
      smooth.x = lerp(smooth.x, target.x, 0.12);
      smooth.y = lerp(smooth.y, target.y, 0.12);
      const reach = rect.width * 0.5 || 1;
      // Read every rect before writing any style: interleaving the two would
      // force a synchronous layout per letter, every frame.
      const rects = spans.map((span) => span.getBoundingClientRect());
      spans.forEach((span, i) => {
        const r = rects[i];
        const dx = r.left + r.width / 2 - smooth.x;
        const dy = r.top + r.height / 2 - smooth.y;
        const t = smoothstep(clamp(1 - Math.hypot(dx, dy) / reach, 0, 1)) * ramp;
        span.style.fontVariationSettings = variation(
          Math.round(lerp(150, 1000, t)),
          Math.round(lerp(40, 151, t)),
          lerp(0, -10, t).toFixed(1)
        );
      });
      raf = requestAnimationFrame(frame);
    };

    // Pause the loop while off-screen.
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(root);
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerout", onOut);
    };
  }, [text]);

  return (
    // The wrapper is the size container that 100cqw resolves against.
    <div className="@container w-full">
      <h1
        ref={rootRef}
        className={`flex justify-between w-full uppercase leading-none whitespace-nowrap cursor-default select-none ${className}`}
        style={{ fontSize }}
      >
        <span className="sr-only">{text}</span>
        {chars.map((char, i) => {
          const letter = (
            <span
              key={reveal ? undefined : i}
              ref={(el) => {
                spanRefs.current[i] = el;
              }}
              aria-hidden={reveal ? undefined : "true"}
              className={`inline-block text-gradient-primary${reveal ? " reveal-letter" : ""}`}
              style={{
                fontFamily: "var(--font-pressure), sans-serif",
                fontVariationSettings: REST,
                ...(reveal && {
                  ...revealDelay(HERO_REVEAL.letters + i * HERO_REVEAL.letterStep),
                  "--punch": PUNCH,
                  "--still": STILL,
                }),
              }}
            >
              {char === " " ? " " : char}
            </span>
          );
          return reveal ? (
            <span key={i} className="reveal-mask" style={{ display: "flex" }} aria-hidden="true">
              {letter}
            </span>
          ) : (
            letter
          );
        })}
      </h1>
    </div>
  );
}
