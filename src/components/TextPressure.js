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

    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const initialRect = root.getBoundingClientRect();
    const target = {
      x: initialRect.left + initialRect.width / 2,
      y: initialRect.top + initialRect.height / 2,
    };
    const smooth = { ...target };
    let raf = 0;
    let visible = true;
    let start = 0;
    let last = 0;
    let rampT = 0;

    const onMove = (e) => {
      target.x = e.clientX;
      target.y = e.clientY;
    };
    if (!coarse) window.addEventListener("pointermove", onMove, { passive: true });

    const frame = (now) => {
      raf = 0;
      if (!visible) return;
      // Advance the ramp by this frame's step, capped, so a long task on the
      // main thread (hydration, the Spline runtime) cannot use it up unseen.
      if (last) rampT = Math.min(1, rampT + Math.min(now - last, 50) / PRESSURE_RAMP_MS);
      last = now;
      const ramp = smoothstep(rampT);
      const rect = root.getBoundingClientRect();
      if (coarse) {
        // No hover on touch: sweep a virtual cursor left <-> right (~7s).
        if (!start) start = now;
        const phase = Math.sin(((now - start) / 7000) * Math.PI * 2);
        target.x = rect.left + rect.width * (0.5 + 0.5 * phase);
        target.y = rect.top + rect.height / 2;
      }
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
