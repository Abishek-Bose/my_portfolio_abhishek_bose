"use client";

import { useRef } from "react";

const BUTTON_BASE = "border flex items-center justify-center touch-none select-none";
const PAD_LOOK =
  "h-12 md:h-14 border-border rounded text-accent-muted active:bg-dark-tertiary active:text-white";

// One press-and-hold button for finger, pen and mouse alike. Pointer events
// are used because React attaches touchstart passively, so a preventDefault
// there never stopped the page from scrolling under a sliding thumb.
// `look` is the size, shape and colours. A button that differs replaces it
// whole, because two classes for the same property do not override each other
// by their order in className.
export function PadButton({ label, onPress, onRelease, look = PAD_LOOK, className = "", children }) {
  // The pointer holding the button, so a second finger that touches it and
  // lifts does not end the first one's press.
  const heldBy = useRef(null);

  // Pointer up, cancel and lost capture can all fire for one press, so only
  // the first of them counts. This keeps a key from staying stuck down.
  const release = (e) => {
    if (e.pointerId !== heldBy.current) return;
    heldBy.current = null;
    onRelease?.();
  };

  const press = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (heldBy.current !== null) return;
    heldBy.current = e.pointerId;
    // Capture keeps the press with this button when the thumb slides off it,
    // and keeps two fingers on two buttons apart.
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    onPress();
  };

  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
      className={`${BUTTON_BASE} ${look} ${className}`}
    >
      {children}
    </button>
  );
}

const ARROW_PROPS = { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 2 };

// Up, Left, Right and Down around a centre cell. onPress and onRelease get
// "up" | "down" | "left" | "right".
export function DPad({ onPress, onRelease, center, className = "" }) {
  const props = (dir) => ({
    onPress: () => onPress(dir),
    onRelease: onRelease ? () => onRelease(dir) : undefined,
  });
  return (
    <div className={`grid grid-cols-3 gap-2 w-40 md:w-[11.5rem] ${className}`}>
      <div />
      <PadButton label="Up" {...props("up")}>
        <svg {...ARROW_PROPS}><path d="M8 2 L8 14 M3 7 L8 2 L13 7" /></svg>
      </PadButton>
      <div />
      <PadButton label="Left" {...props("left")}>
        <svg {...ARROW_PROPS}><path d="M2 8 L14 8 M7 3 L2 8 L7 13" /></svg>
      </PadButton>
      {center}
      <PadButton label="Right" {...props("right")}>
        <svg {...ARROW_PROPS}><path d="M2 8 L14 8 M9 3 L14 8 L9 13" /></svg>
      </PadButton>
      <div />
      <PadButton label="Down" {...props("down")}>
        <svg {...ARROW_PROPS}><path d="M8 2 L8 14 M3 9 L8 14 L13 9" /></svg>
      </PadButton>
      <div />
    </div>
  );
}
