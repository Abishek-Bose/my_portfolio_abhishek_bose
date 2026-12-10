"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCursorHover } from "@/lib/CursorContext";
import {
  scrollToTop,
  BACK_TO_TOP_AFTER_SCREENS,
  BACK_TO_TOP_LABEL,
} from "@/lib/scrollTop";

// Pages where the corner never shows. On /play it would sit on the game's
// controls (FIRE, board cells, NEW GAME), and a tap meant for them would leave
// the game. The footer's links still give /play a way out.
const HIDDEN_ON = ["/play"];

// Sections the corner steps aside for while they are on screen: the contact
// form, which sits in that corner and is where [Let's Talk →] leads anyway,
// and the footer, which has the same links and its own year.
const STEP_ASIDE_FOR = "#contact, footer";

// The fixed bottom-right corner, on every page: [Let's Talk →] to the contact
// form with the year beneath, and [↑ TOP] beside the link once the visitor has
// scrolled past a screen. Plain bracket text, blended with `difference`, so it
// turns dark over light content (the service cards) and stays readable. Where
// the hero's own links reach that corner on the first screen, it waits for
// that first screen of scrolling too (see waitForScroll below).
export default function CornerDock() {
  const pathname = usePathname();
  const linkHover = useCursorHover("link");
  const [pastScreen, setPastScreen] = useState(false);
  const [steppedAside, setSteppedAside] = useState(false);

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

  // Pages are swapped by client-side navigation, so find the sections again
  // each time the path changes. The bottom margin makes the corner step aside
  // as soon as one of them reaches the corner's own height above the screen
  // edge. Each callback only lists the sections that changed, so the ones in
  // view are kept in a set.
  useEffect(() => {
    const sections = document.querySelectorAll(STEP_ASIDE_FOR);
    if (!sections.length) return;
    const inView = new Set();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inView.add(entry.target);
          else inView.delete(entry.target);
        }
        setSteppedAside(inView.size > 0);
      },
      { rootMargin: "0px 0px -120px 0px" }
    );
    sections.forEach((section) => observer.observe(section));
    return () => {
      observer.disconnect();
      setSteppedAside(false);
    };
  }, [pathname]);

  const shown = !HIDDEN_ON.includes(pathname) && !steppedAside;
  // On the home page a plain anchor, like the hero's: the browser's own jump
  // to #contact also moves the keyboard's place there, so the next Tab enters
  // the form. next/link only scrolls, which would leave focus on this corner,
  // the last thing on the page. Other pages need next/link to reach "/".
  const onHome = pathname === "/";
  const TalkLink = onHome ? "a" : Link;

  // Literal class names, so Tailwind can see them at build time.
  const hidden = "opacity-0 invisible pointer-events-none";
  // Before the first screen of scrolling the corner waits wherever the hero's
  // links reach it: phones (below md), screens below xl that are under 900px
  // tall (landscape phones, tablets, small laptops) and any window under
  // 600px tall. The three utilities share one media query.
  const waitForScroll =
    "[@media(width<48rem),(width<80rem)_and_(height<900px),(height<600px)]:opacity-0 [@media(width<48rem),(width<80rem)_and_(height<900px),(height<600px)]:invisible";
  const waitForScrollNoClick =
    "[@media(width<48rem),(width<80rem)_and_(height<900px),(height<600px)]:pointer-events-none";
  const fade =
    "transition-[opacity,visibility] duration-300 motion-reduce:transition-none";
  // The corner itself lets clicks through: only the two controls take them,
  // so the gap, the year and the empty [↑ TOP] slot never cover what is
  // beneath. While the corner is hidden its `invisible` is inherited, and
  // hidden elements take no clicks either.
  const clickable = shown ? "pointer-events-auto" : "";
  // A hover underline rather than a colour: under the `difference` blend the
  // site's green would show as purple over the light service cards.
  const control = "group min-h-11 inline-flex items-center whitespace-nowrap";
  const underline =
    "absolute -bottom-1 inset-x-0 h-px bg-current origin-left scale-x-0 group-hover:scale-x-100 group-active:scale-x-100 transition-transform duration-300 motion-reduce:transition-none";

  return (
    <div
      className={`fixed bottom-4 right-6 md:bottom-8 md:right-12 z-40 pointer-events-none mix-blend-difference text-white text-right text-base md:text-xl font-medium tracking-wide ${fade} ${
        shown ? "" : hidden
      } ${pastScreen ? "" : waitForScroll}`}
    >
      <div className="flex justify-end gap-x-6">
        <button
          type="button"
          aria-label={BACK_TO_TOP_LABEL}
          onClick={scrollToTop}
          className={`${control} cursor-pointer bg-transparent p-0 border-0 transition-[opacity,visibility] duration-300 motion-reduce:transition-none ${
            pastScreen ? clickable : hidden
          }`}
          {...linkHover}
        >
          <span className="relative">
            [↑ TOP]
            <span aria-hidden="true" className={underline} />
          </span>
        </button>
        <TalkLink
          href={onHome ? "#contact" : "/#contact"}
          aria-label="Let's talk"
          className={`${control} ${clickable} ${pastScreen ? "" : waitForScrollNoClick}`}
          {...linkHover}
        >
          <span className="relative">
            {"[Let's Talk →]"}
            <span aria-hidden="true" className={underline} />
          </span>
        </TalkLink>
      </div>
      {/* The year the page was rendered (at build time, as pages are
          prerendered). suppressHydrationWarning only silences the mismatch
          for a visitor whose clock has passed New Year since; React keeps the
          prerendered text. */}
      <p suppressHydrationWarning>&copy; {new Date().getFullYear()}</p>
    </div>
  );
}
