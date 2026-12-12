"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import Footer from "@/components/Footer";
import SnakeGame from "@/components/SnakeGame";
import Game2048 from "@/components/Game2048";
import Minesweeper from "@/components/Minesweeper";
import { useCursorHover } from "@/lib/CursorContext";
import { siteConfig } from "@/lib/data";
import { FRAME, SCORE_LINE, BOARD, BOARD_SIZE, PADS, DPAD_PLACE, DPAD_HEIGHT } from "@/lib/kingsGambit/layout";
import { isMuted, setMuted, subscribeMuted, getMutedServerSnapshot } from "@/lib/sound";

// The shooter and its rules are a sizeable chunk of code, so it loads only when
// its tab is opened (or about to be: see the tab's hover handler). The
// placeholder has the game's own layout, so the page does not jump.
const loadGambit = () => import("@/components/KingsGambit");
const KingsGambit = dynamic(loadGambit, {
  ssr: false,
  loading: () => (
    <div className={FRAME}>
      <div className={SCORE_LINE} />
      <div className={BOARD} style={BOARD_SIZE} />
      <div className={PADS}>
        <div className={`${DPAD_PLACE} ${DPAD_HEIGHT}`} />
      </div>
    </div>
  ),
});

// Chess is the biggest game and the only one that starts a worker, so it loads
// when the Play page does but never in the server's HTML. The placeholder holds
// the board's place so nothing jumps.
const ChessGame = dynamic(() => import("@/components/ChessGame"), {
  ssr: false,
  loading: () => (
    <div className="aspect-square w-full max-w-[500px] rounded-lg border border-border bg-dark-secondary" />
  ),
});

// "source" is the game's path in the repo; a path without ".js" is a folder.
const GAMES = [
  { id: "snake", label: "Snake", Component: SnakeGame, source: "src/components/SnakeGame.js" },
  { id: "gambit", label: "King's Gambit", Component: KingsGambit, warm: loadGambit, source: "src/lib/kingsGambit" },
  { id: "chess", label: "Chess", Component: ChessGame, source: "src/lib/chess" },
  { id: "2048", label: "2048", Component: Game2048, source: "src/components/Game2048.js" },
  { id: "minesweeper", label: "Minesweeper", Component: Minesweeper, source: "src/components/Minesweeper.js" },
];

// Width of the fade at each edge of the tab row, in px. The chosen tab is
// scrolled at least this far in, so its label is never drawn faded.
const TAB_FADE = 48;

export default function PlayPage() {
  const linkHover = useCursorHover("link");
  const [active, setActive] = useState("snake");
  const muted = useSyncExternalStore(subscribeMuted, isMuted, getMutedServerSnapshot);
  const activeGame = GAMES.find((g) => g.id === active);
  const ActiveComponent = activeGame.Component;
  const sourceUrl = `${siteConfig.repoUrl}/${activeGame.source.endsWith(".js") ? "blob" : "tree"}/master/${activeGame.source}`;

  const toggleMute = () => setMuted(!muted);

  // On phones the five tabs are wider than the screen, so they scroll sideways
  // in one row instead of wrapping onto three. A fade marks each side that has
  // more tabs; the chosen tab is brought fully into view.
  const tabsRef = useRef(null);
  const [more, setMore] = useState({ left: false, right: false });
  useEffect(() => {
    const row = tabsRef.current;
    if (!row) return;
    const measure = () => {
      const left = row.scrollLeft > 1;
      const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 1;
      setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
    };
    measure();
    row.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(row);
    return () => {
      row.removeEventListener("scroll", measure);
      ro.disconnect();
    };
  }, []);
  useEffect(() => {
    const row = tabsRef.current;
    const tab = row?.querySelector('[aria-current="true"]');
    if (!row || !tab) return;
    // Scrolls the row only, never the page, keeping the tab clear of the fades.
    const start = tab.offsetLeft - TAB_FADE;
    const end = tab.offsetLeft + tab.offsetWidth + TAB_FADE - row.clientWidth;
    const target = row.scrollLeft > start ? start : row.scrollLeft < end ? end : row.scrollLeft;
    if (target !== row.scrollLeft) row.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }, [active]);
  const overflowing = more.left || more.right;
  // A text arrow beside the tabs, so a phone visitor sees there are more games.
  // It stays put while the row overflows, so the row's width does not change as
  // it scrolls.
  const scrollTabs = () => {
    const row = tabsRef.current;
    if (!row) return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    if (more.right) row.scrollBy({ left: Math.round(row.clientWidth * 0.7), behavior });
    else row.scrollTo({ left: 0, behavior });
  };
  const tabsMask = overflowing
    ? `linear-gradient(to right, ${more.left ? `transparent 0, #000 ${TAB_FADE}px` : "#000 0"}, ${more.right ? `#000 calc(100% - ${TAB_FADE}px), transparent 100%` : "#000 100%"})`
    : undefined;

  return (
    <main className="min-h-screen bg-dark text-white">
      <section className="pt-32 pb-20 px-6 md:px-12 max-w-7xl mx-auto">
        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="text-4xl md:text-6xl font-bold tracking-tight"
        >
          Play
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15, ease: "easeOut" }}
          className="mt-4 text-lg text-accent-muted max-w-2xl"
        >
          Take a break. Have some fun.
        </motion.p>

        {/* Game selector */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3, ease: "easeOut" }}
          className="mt-12 flex items-center justify-between gap-2 border-b border-border"
        >
          {/* One row that scrolls sideways when it does not fit. It overlaps the
              border by a pixel so the underline sits on it, inside the row,
              which clips anything outside it. */}
          <div
            ref={tabsRef}
            className="-mb-px flex min-w-0 items-center overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-1 md:gap-2"
            style={{ maskImage: tabsMask, WebkitMaskImage: tabsMask }}
          >
            {GAMES.map((g) => (
              <button
                key={g.id}
                onClick={() => setActive(g.id)}
                aria-current={active === g.id ? "true" : undefined}
                onPointerEnter={g.warm}
                onFocus={g.warm}
                {...linkHover}
                className={`relative shrink-0 whitespace-nowrap px-3 md:px-5 py-3 text-xs sm:text-sm tracking-wider transition-colors ${
                  active === g.id ? "text-accent" : "text-accent-muted hover:text-white"
                }`}
              >
                {g.label.toUpperCase()}
                {active === g.id && (
                  <motion.span
                    layoutId="game-tab-underline"
                    className="absolute left-0 right-0 bottom-0 h-px bg-accent"
                  />
                )}
              </button>
            ))}
          </div>
          {overflowing && (
            <button
              onClick={scrollTabs}
              {...linkHover}
              aria-label={more.right ? "Show more games" : "Back to the first games"}
              className="shrink-0 px-2 py-3 text-sm text-accent-muted hover:text-white transition-colors"
            >
              {more.right ? "\u2192" : "\u2190"}
            </button>
          )}
          {/* Taller under sm so the tap target matches the tabs */}
          <button
            onClick={toggleMute}
            {...linkHover}
            aria-label={muted ? "Unmute sound" : "Mute sound"}
            title={muted ? "Unmute" : "Mute"}
            className="shrink-0 px-3 py-3 sm:py-2 text-accent-muted hover:text-accent transition-colors"
          >
            {muted ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>
        </motion.div>

        {/* Active game */}
        <div className="mt-12 flex justify-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="w-full flex justify-center"
            >
              <ActiveComponent />
            </motion.div>
          </AnimatePresence>
        </div>
        {/* Outside the keyed block above so it does not flash on a tab change */}
        <div className="flex justify-center">
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`View source of ${activeGame.label} on GitHub (opens in a new tab)`}
            {...linkHover}
            className="mt-8 text-xs font-mono uppercase tracking-wider text-accent-muted hover:text-accent transition-colors"
          >
            [View source ↗]
          </a>
        </div>
      </section>
      <Footer />
    </main>
  );
}
