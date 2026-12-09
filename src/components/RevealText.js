"use client";

// Cinematic type for section headings and their copy, played once as the
// block scrolls into view. A heading's lines glide in from a side while their
// letters rise out of a mask one after another; labels and intro lines rise
// word by word. The motion itself is CSS (.cine-* in src/app/globals.css),
// which also gives people who ask for less motion a plain fade.
//
// Usage: wrap the copy in one <RevealBlock> (the trigger), and put
// <RevealLetters>, <RevealWords> and <RevealPiece> anywhere inside it. Every
// piece takes `delay`, in seconds after the block comes into view.
//
// Screen readers and search engines get each text whole (an sr-only copy);
// the split letters and words are aria-hidden.

import { Fragment, useRef } from "react";
import { useInView } from "framer-motion";
import { revealViewport } from "@/lib/reveal";
import { revealDelay } from "@/lib/heroReveal";

// Gap between neighbouring letters / words starting, in seconds.
export const LETTER_STEP = 0.03;
export const WORD_STEP = 0.025;
// Letters start this long after their line begins to glide, so the glide is
// already under way as they rise.
const LETTERS_AFTER_LINE = 0.08;

// The trigger. Renders `as` (default div) and marks it data-shown once it is
// in view; until then every piece inside stays hidden.
export function RevealBlock({
  as: Tag = "div",
  amount = 0.3,
  className = "",
  children,
  ...rest
}) {
  const ref = useRef(null);
  const shown = useInView(ref, revealViewport(amount));
  return (
    <Tag
      ref={ref}
      data-cine=""
      data-shown={shown ? "" : undefined}
      className={className}
      {...rest}
    >
      {children}
    </Tag>
  );
}

// One line of display type. The line glides in from `from` ("left" or
// "right"; leave it out for no glide) and its letters rise in turn.
// `className` sets the line's display: "block" (the default) for a line of
// its own, "inline-block" to share a line. Not "inline": an inline box
// cannot be transformed, so it would not glide.
export function RevealLetters({
  text,
  from,
  delay = 0,
  step = LETTER_STEP,
  className = "block",
}) {
  const words = text.split(" ");
  // Index of each word's first letter across the whole line, for the stagger.
  const starts = [];
  let count = 0;
  for (const word of words) {
    starts.push(count);
    count += [...word].length;
  }
  const lead = delay + (from ? LETTERS_AFTER_LINE : 0);
  return (
    <span
      className={`${from ? `cine-from-${from} ` : ""}${className}`}
      style={from ? revealDelay(delay) : undefined}
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, w) => (
          <Fragment key={w}>
            {w > 0 && " "}
            <span className="cine-mask">
              {[...word].map((char, c) => (
                <span
                  key={c}
                  className="cine-letter"
                  style={revealDelay(lead + (starts[w] + c) * step)}
                >
                  {char}
                </span>
              ))}
            </span>
          </Fragment>
        ))}
      </span>
    </span>
  );
}

// Running copy (a label, an intro line): each word rises and sharpens in
// turn. Renders no wrapper of its own, so the caller's element keeps its
// layout and wrapping.
export function RevealWords({ text, delay = 0, step = WORD_STEP }) {
  const words = text.split(" ");
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, w) => (
          <Fragment key={w}>
            {w > 0 && " "}
            <span className="cine-word" style={revealDelay(delay + w * step)}>
              {word}
            </span>
          </Fragment>
        ))}
      </span>
    </>
  );
}

// Anything else that should rise like a letter (an icon or a mark within a
// heading). Decorative: it is aria-hidden, so give it no text a reader needs.
export function RevealPiece({ delay = 0, className = "", children }) {
  return (
    <span className={`cine-mask ${className}`} aria-hidden="true">
      <span className="cine-letter" style={revealDelay(delay)}>
        {children}
      </span>
    </span>
  );
}
