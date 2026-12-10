"use client";

import { useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import Footer from "@/components/Footer";
import SnakeGame from "@/components/SnakeGame";
import Game2048 from "@/components/Game2048";
import Minesweeper from "@/components/Minesweeper";
import { useCursorHover } from "@/lib/CursorContext";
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

const GAMES = [
  { id: "snake", label: "Snake", Component: SnakeGame },
  { id: "gambit", label: "King's Gambit", Component: KingsGambit, warm: loadGambit },
  { id: "chess", label: "Chess", Component: ChessGame },
  { id: "2048", label: "2048", Component: Game2048 },
  { id: "minesweeper", label: "Minesweeper", Component: Minesweeper },
];

export default function PlayPage() {
  const linkHover = useCursorHover("link");
  const [active, setActive] = useState("snake");
  const muted = useSyncExternalStore(subscribeMuted, isMuted, getMutedServerSnapshot);
  const ActiveComponent = GAMES.find((g) => g.id === active).Component;

  const toggleMute = () => setMuted(!muted);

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
          className="mt-12 flex items-start sm:items-center justify-between border-b border-border"
        >
          {/* Two columns under sm so all five tabs fit; cells hug their labels so the
              underline stays under the text. Flex row from sm up as before */}
          <div className="grid grid-cols-[repeat(2,max-content)] justify-items-start sm:flex sm:items-center sm:gap-1 md:gap-2">
            {GAMES.map((g) => (
              <button
                key={g.id}
                onClick={() => setActive(g.id)}
                onPointerEnter={g.warm}
                onFocus={g.warm}
                {...linkHover}
                className={`relative px-2 sm:px-3 md:px-5 py-3 text-xs sm:text-sm tracking-wider transition-colors ${
                  active === g.id ? "text-accent" : "text-accent-muted hover:text-white"
                }`}
              >
                {g.label.toUpperCase()}
                {active === g.id && (
                  <motion.span
                    layoutId="game-tab-underline"
                    className="absolute left-0 right-0 -bottom-px h-px bg-accent"
                  />
                )}
              </button>
            ))}
          </div>
          {/* Taller under sm so the tap target matches the 40px tabs */}
          <button
            onClick={toggleMute}
            {...linkHover}
            aria-label={muted ? "Unmute sound" : "Mute sound"}
            title={muted ? "Unmute" : "Mute"}
            className="px-3 py-3 sm:py-2 text-accent-muted hover:text-accent transition-colors"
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
      </section>
      <Footer />
    </main>
  );
}
