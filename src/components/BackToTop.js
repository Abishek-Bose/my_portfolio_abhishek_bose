"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useCursorHover } from "@/lib/CursorContext";
import {
  scrollToTop,
  BACK_TO_TOP_AFTER_SCREENS,
  BACK_TO_TOP_LABEL,
} from "@/lib/scrollTop";

// Pages where the floating label never shows. On /play, a phone held sideways
// scrolls past one screen while still inside the game, so the label would sit
// on the game's controls (FIRE, board cells, NEW GAME) and a tap meant for them
// would scroll the page away mid-game. The footer's [↑ BACK TO TOP] link still
// gives /play a way back up.
const HIDDEN_ON = ["/play"];

// The floating [↑ TOP] label. It appears once the visitor has scrolled past a
// screen, and steps aside while the footer is on screen, because the footer
// has its own [↑ BACK TO TOP] link and this label would cover its content.
export default function BackToTop() {
  const pathname = usePathname();
  const linkHover = useCursorHover("link");
  const [pastScreen, setPastScreen] = useState(false);
  const [footerInView, setFooterInView] = useState(false);

  useEffect(() => {
    const update = () =>
      setPastScreen(window.scrollY > BACK_TO_TOP_AFTER_SCREENS * window.innerHeight);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  // Pages are swapped by client-side navigation, so find the footer again each
  // time the path changes. The bottom margin makes the label step aside as soon
  // as the footer reaches the label's own height above the screen edge.
  useEffect(() => {
    const footer = document.querySelector("footer");
    if (!footer) return;
    const observer = new IntersectionObserver(
      ([entry]) => setFooterInView(entry.isIntersecting),
      { rootMargin: "0px 0px -88px 0px" }
    );
    observer.observe(footer);
    return () => {
      observer.disconnect();
      setFooterInView(false);
    };
  }, [pathname]);

  const visible = !HIDDEN_ON.includes(pathname) && pastScreen && !footerInView;

  return (
    <button
      type="button"
      aria-label={BACK_TO_TOP_LABEL}
      onClick={scrollToTop}
      className={`fixed bottom-6 right-6 md:bottom-8 md:right-12 z-40 min-h-11 px-4 bg-ink/80 backdrop-blur-md border border-border text-xs uppercase tracking-widest text-white hover:text-accent active:text-accent transition-[opacity,transform,visibility] duration-300 motion-reduce:transition-none ${
        visible
          ? "opacity-100 translate-y-0 visible"
          : "opacity-0 translate-y-2 invisible pointer-events-none"
      }`}
      {...linkHover}
    >
      [↑ TOP]
    </button>
  );
}
