"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createGame, step } from "@/lib/kingsGambit/engine";
import { createView } from "@/lib/kingsGambit/render";
import { W, H, laneY, PLAYER, HIGHSCORE_KEY, BOSS_NAMES } from "@/lib/kingsGambit/config";
import { FRAME, SCORE_LINE, BOARD, BOARD_SIZE, PADS, DPAD_PLACE } from "@/lib/kingsGambit/layout";
import { playGambitEvent, unlockSound } from "@/lib/sound";
import { usePersistentNumber } from "@/lib/usePersistentNumber";
import { useCursorHover } from "@/lib/CursorContext";
import { DPad, PadButton } from "@/components/GamePad";

// Keys are read by `code`, so WASD stays where it is on any keyboard layout.
const GROUPS = {
  up: ["ArrowUp", "KeyW"],
  down: ["ArrowDown", "KeyS"],
  left: ["ArrowLeft", "KeyA"],
  right: ["ArrowRight", "KeyD"],
  fire: ["Space"],
  special: ["KeyX", "ShiftLeft", "ShiftRight"],
};
const GAME_KEYS = new Set(Object.values(GROUPS).flat());
const MOVE_KEYS = new Set([...GROUPS.up, ...GROUPS.down, ...GROUPS.left, ...GROUPS.right]);
const ACTION_KEYS = new Set(["Space", "Enter", "NumpadEnter"]);
const PAUSE_KEYS = new Set(["KeyP", "Escape"]);

// After a game ends the player is usually still holding fire, so the buttons
// that start a new game ignore input for this long.
const LOCK_MS = 800;
// A tap that pauses must not also press RESUME as the overlay appears.
const RESUME_GUARD_MS = 350;
// How long the last frames keep animating after a game ends (explosions).
const AFTERGLOW_MS = 2500;
// More device pixels than this per CSS pixel cost speed and cannot be seen.
const MAX_DPR = 3;

// The overlays tighten on small boards: held sideways, and on the narrowest phones
// (the board is a size container, so @max-* asks for its width).
const BTN =
  "px-6 py-2.5 border text-sm tracking-wider transition-all duration-200 touch-wide:px-4 touch-wide:py-1.5 touch-wide:text-xs @max-[19rem]:px-4 @max-[19rem]:py-1.5 @max-[19rem]:text-xs";
const HEAD = "text-[clamp(1.1rem,6cqw,1.7rem)] font-bold text-white";
const HINT = "text-[clamp(9px,2.3cqw,12px)] text-accent-muted";
const BTN_MAIN = `${BTN} border-accent text-accent hover:bg-accent hover:text-black`;
const BTN_SIDE = `${BTN} border-border text-accent-muted hover:border-white hover:text-white`;

const GAMBIT_TIP = (
  <>
    Hold <span className="touch-ui:hidden">X</span>
    <span className="hidden touch-ui:inline">SPECIAL</span> to give up a life and clear the board
  </>
);

const isTyping = (el) =>
  !!el &&
  (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

const subscribeCalm = (onChange) => {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
const getCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const getCalmServer = () => false;

// The picture behind the title: a few pieces drifting past the ship. It is a
// plain state object that render.js can draw, never stepped by the engine.
function makeTitleScene() {
  const s = createGame({ level: 1, seed: 11 });
  s.phase = "wave";
  s.special = null; // no special box on the title
  s.player.x = 70;
  s.player.y = H / 2;
  s.player.safe = 0; // a run starts with a moment of blinking safety; this is not one
  const mk = (id, type, x, lane) => ({
    id, type, x, y: laneY(lane), hp: 1, maxHp: 1, flash: 0, warn: 0, air: 0,
    carrier: false, promoted: false, boss: false,
  });
  // Kept to the first and last lanes, above and below the title text. All at one
  // speed, so they never run into each other.
  s.pieces = [
    mk(1, "pawn", 300, 0),
    mk(2, "pawn", 340, 0),
    mk(3, "bishop", 440, 0),
    mk(4, "rook", 250, 7),
    mk(5, "pawn", 350, 7),
    mk(6, "knight", 460, 7),
  ];
  return s;
}

export default function KingsGambit() {
  const buttonHover = useCursorHover("button");
  const calm = useSyncExternalStore(subscribeCalm, getCalm, getCalmServer);
  const [highScore, setHighScore] = usePersistentNumber(HIGHSCORE_KEY, 0);

  // What the DOM shows. Everything that changes every frame lives in refs.
  const [screen, setScreen] = useState("idle"); // idle | playing | paused | over | won
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(PLAYER.lives);
  const [banner, setBanner] = useState(null);
  const [result, setResult] = useState({ score: 0, level: 1, best: false });

  const rootRef = useRef(null);
  const padsRef = useRef(null);
  const canvasRef = useRef(null);
  const playRef = useRef(null);
  const paintRef = useRef(null);
  const viewRef = useRef(null);
  const gameRef = useRef(null);
  const titleRef = useRef(null);
  const screenRef = useRef("idle");
  const bestRef = useRef(0);
  const downRef = useRef(new Set()); // key codes that count as held now
  const physRef = useRef(new Set()); // key codes physically down, on any screen
  const staleRef = useRef(new Set()); // keys still down from play that has stopped
  const padRef = useRef({});
  const inputRef = useRef({ up: false, down: false, left: false, right: false, fire: false, special: false });
  const shownRef = useRef({ score: 0, lives: PLAYER.lives });
  const bannerEndRef = useRef(0);
  const bannerIdRef = useRef(0);
  const lockUntilRef = useRef(0);
  const pausedAtRef = useRef(0);
  const gambitShownRef = useRef(false);

  const go = useCallback((next) => {
    screenRef.current = next;
    setScreen(next);
  }, []);

  // Play begins: a direction that is physically held counts at once, because the
  // key that started the run has stopped its auto-repeat. Fire and the special
  // need a fresh press.
  const takeKeys = useCallback(() => {
    downRef.current = new Set([...physRef.current].filter((code) => MOVE_KEYS.has(code)));
  }, []);

  // Play stops: nothing counts as held, and until they are let go these keys must
  // neither scroll the page nor press a button.
  const dropKeys = useCallback(() => {
    staleRef.current = new Set(physRef.current);
    downRef.current.clear();
  }, []);

  const start = useCallback(
    (level = 1) => {
      unlockSound();
      viewRef.current ??= createView();
      gameRef.current = createGame({ level });
      viewRef.current.clear();
      takeKeys();
      shownRef.current = { score: 0, lives: PLAYER.lives };
      bannerEndRef.current = 0;
      setScore(0);
      setLives(PLAYER.lives);
      setBanner(null);
      go("playing");
    },
    [go, takeKeys]
  );

  const pause = useCallback(() => {
    if (screenRef.current !== "playing") return;
    dropKeys();
    pausedAtRef.current = performance.now();
    setBanner(null);
    bannerEndRef.current = 0;
    go("paused");
  }, [go, dropKeys]);

  const resume = useCallback(
    (guard) => {
      if (screenRef.current !== "paused") return;
      if (guard && performance.now() - pausedAtRef.current < RESUME_GUARD_MS) return;
      unlockSound();
      takeKeys();
      go("playing");
    },
    [go, takeKeys]
  );

  // The main button of whatever screen is up: FIRE does this, and so do Enter and
  // Space when no button has the focus.
  const primary = useCallback(() => {
    const scr = screenRef.current;
    if (scr === "paused") return resume(false);
    if (scr === "idle") return start(1);
    if (performance.now() < lockUntilRef.current) return;
    if (scr === "over") return start(gameRef.current && gameRef.current.level > 1 ? gameRef.current.level : 1);
    if (scr === "won") return start(1);
  }, [resume, start]);

  // A click on a button of the end screens, ignored while the lock runs.
  const startLocked = useCallback(
    (level) => {
      if (performance.now() < lockUntilRef.current) return;
      start(level);
    },
    [start]
  );

  // -- keyboard ------------------------------------------------------------
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      const code = e.code;
      // A held key repeats. e.repeat also catches one that was pressed before this
      // game was on the page, such as Enter held on the tab that opened it.
      const fresh = !e.repeat && !physRef.current.has(code);
      physRef.current.add(code);
      if (fresh) staleRef.current.delete(code);
      const scr = screenRef.current;

      if (scr === "playing") {
        if (PAUSE_KEYS.has(code)) {
          e.preventDefault();
          if (fresh) pause();
        } else if (GAME_KEYS.has(code)) {
          e.preventDefault();
          downRef.current.add(code);
        }
        return;
      }
      if (staleRef.current.has(code)) {
        e.preventDefault();
      } else if (ACTION_KEYS.has(code)) {
        // A focused button does its own job: the ones on the overlays, and any
        // link or button elsewhere on the page. The touch pads have none here.
        const btn = e.target?.closest?.("button, a, [role=button]");
        const pad = btn && padsRef.current?.contains(btn);
        if (btn && !pad) {
          if (!fresh && rootRef.current?.contains(btn)) e.preventDefault();
          return;
        }
        e.preventDefault();
        if (fresh) primary();
      } else if (PAUSE_KEYS.has(code) && scr === "paused" && fresh) {
        resume(false);
      }
    };
    const onKeyUp = (e) => {
      physRef.current.delete(e.code);
      downRef.current.delete(e.code);
      staleRef.current.delete(e.code);
    };
    // Keys let go while the window was away never send their keyup.
    const onAway = () => {
      physRef.current.clear();
      downRef.current.clear();
      pause();
    };
    const onVisibility = () => {
      if (document.hidden) onAway();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onAway);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onAway);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pause, resume, primary]);

  // Let Enter or Space start the game right after the tab is opened.
  useEffect(() => {
    if (!isTyping(document.activeElement)) playRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    bestRef.current = highScore;
  }, [highScore]);

  // -- canvas size ---------------------------------------------------------
  // The backing store has exactly the device pixels the canvas covers, so the art
  // is crisp on every screen and survives rotation and zoom without a restart.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // The browser's own count of device pixels, where it gives one: at a ratio
    // such as 1.25 it can differ by one from the sum. Device emulation in the dev
    // tools gives CSS pixels instead, hence the check that the two roughly agree.
    let box = null;
    const size = (exact, css, dpr) => {
      const n = exact && Math.abs(exact - css * dpr) < 2 ? exact : css * dpr;
      return Math.max(1, Math.round(n * Math.min(1, MAX_DPR / dpr)));
    };
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = size(box?.inlineSize, canvas.clientWidth, dpr);
      const h = size(box?.blockSize, canvas.clientHeight, dpr);
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      paintRef.current?.(0, performance.now());
    };
    fit();
    const ro = new ResizeObserver((entries) => {
      box = entries[0].devicePixelContentBoxSize?.[0] ?? null;
      fit();
    });
    try {
      // also fires when only the pixel ratio changes, as between two monitors
      ro.observe(canvas, { box: "device-pixel-content-box" });
    } catch {
      ro.observe(canvas); // Safari
    }
    window.addEventListener("resize", fit); // zoom
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  // -- the loop ------------------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    viewRef.current ??= createView();
    const view = viewRef.current;
    if (screen === "idle") titleRef.current ??= makeTitleScene();

    const paint = (dt, now) => {
      // One scale for both axes. The border makes the canvas a hair wider than
      // 500:320, so the bottom loses a pixel rather than the art its sharpness.
      const k = canvas.width / W;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      const st = screenRef.current === "idle" ? titleRef.current : gameRef.current;
      if (st) view.draw(ctx, st, { dt, now, calm });
    };
    paintRef.current = paint;
    paint(0, performance.now());

    const animated = screen === "playing" || screen === "over" || screen === "won" || (screen === "idle" && !calm);
    if (!animated) return;

    let raf = 0;
    let last = performance.now();
    const began = last;
    let titleT = 0;

    const showBanner = (g, title, sub, secs, small = false) => {
      bannerIdRef.current += 1;
      bannerEndRef.current = g.time + secs;
      setBanner({ id: bannerIdRef.current, title, sub, small });
    };

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;

      if (screen === "idle") {
        const t = titleRef.current;
        titleT += dt;
        t.time = titleT;
        // beside PLAY: any further and it passes behind the text on a phone
        t.player.y = H / 2 + Math.sin(titleT * 0.9) * 16;
        for (const p of t.pieces) {
          p.x -= 14 * dt;
          if (p.x < -30) p.x += W + 60;
        }
        paint(dt, now);
        return;
      }

      if (screen !== "playing") {
        paint(dt, now);
        if (now - began > AFTERGLOW_MS) cancelAnimationFrame(raf);
        return;
      }

      const g = gameRef.current;
      const inp = inputRef.current;
      const d = downRef.current;
      const pad = padRef.current;
      for (const name in GROUPS) {
        let on = !!pad[name];
        if (!on) for (const code of GROUPS[name]) if (d.has(code)) on = true;
        inp[name] = on;
      }

      const events = step(g, inp, dt);
      let ended = null;
      if (events.length) {
        view.push(events);
        for (const e of events) {
          playGambitEvent(e);
          switch (e.type) {
            case "levelStart":
              showBanner(g, e.name, `Level ${e.level}`, 1.5);
              break;
            case "bossStart":
              showBanner(g, e.name, "Boss", 2);
              break;
            case "check":
              showBanner(g, "Check", "The King is open", 1.8);
              break;
            case "special":
              // The first time the box runs empty, say what the button does now.
              if (!gambitShownRef.current && !g.special.kind && g.lives > 1) {
                gambitShownRef.current = true;
                showBanner(g, GAMBIT_TIP, "Out of specials", 3, true);
              }
              break;
            case "gambit":
              gambitShownRef.current = true;
              showBanner(g, "Gambit", "A life for the board", 1.2);
              break;
            case "bossDown":
              if (e.name === BOSS_NAMES[BOSS_NAMES.length - 1]) showBanner(g, "Checkmate", null, 2.4);
              break;
            case "levelClear":
              if (e.level < BOSS_NAMES.length) showBanner(g, `Level ${e.level} clear`, e.noHit ? "No hit, +1000" : null, 2.2);
              break;
            case "over":
              ended = "over";
              break;
            case "won":
              ended = "won";
              break;
            default:
              break;
          }
        }
      }
      if (bannerEndRef.current && g.time >= bannerEndRef.current) {
        bannerEndRef.current = 0;
        setBanner(null);
      }
      const shown = shownRef.current;
      if (g.score !== shown.score) {
        shown.score = g.score;
        setScore(g.score);
      }
      if (g.lives !== shown.lives) {
        shown.lives = g.lives;
        setLives(g.lives);
      }

      paint(dt, now);

      if (ended) {
        const best = g.score > bestRef.current && g.score > 0;
        if (best) setHighScore(g.score);
        setResult({ score: g.score, level: g.level, best });
        lockUntilRef.current = performance.now() + LOCK_MS;
        dropKeys();
        bannerEndRef.current = 0;
        setBanner(null);
        go(ended);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [screen, calm, go, dropKeys, setHighScore]);

  const setPad = (name, on) => {
    padRef.current[name] = on;
  };

  const srText = {
    idle: "",
    playing: "Playing",
    paused: "Paused",
    over: `Game over. Score ${result.score}.${result.best ? " New high score." : ""}`,
    won: `Checkmate. You won with ${result.score} points.${result.best ? " New high score." : ""}`,
  }[screen];

  const reached = result.level;

  return (
    <div ref={rootRef} className={FRAME}>
      <p className="sr-only" role="status" aria-live="polite">{srText}</p>

      {/* Score line */}
      <div className={SCORE_LINE}>
        <div className="text-accent-muted">
          Score: <span className="text-white font-mono">{score}</span>
        </div>
        <div className="text-accent-muted">
          Lives: <span className="sr-only">{lives}</span>
          <span aria-hidden="true" className="text-accent font-mono">{"\u2665".repeat(Math.max(lives, 0))}</span>
        </div>
        <div className="text-accent-muted">
          Best: <span className="text-accent font-mono">{highScore}</span>
        </div>
      </div>

      {/* Board */}
      <div
        className={`${BOARD} @container`}
        style={{ ...BOARD_SIZE, cursor: "none" }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="King's Gambit game board"
          className="block w-full h-full"
          style={{ touchAction: "none" }}
          onPointerUp={(e) => {
            if (e.pointerType !== "mouse") pause();
          }}
        />

        {banner && (
          <div
            key={banner.id}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[14%] flex flex-col items-center text-center px-3"
          >
            {banner.sub && (
              <div className="text-[clamp(8px,2.2cqw,11px)] uppercase tracking-[0.2em] text-accent-muted">
                {banner.sub}
              </div>
            )}
            <div
              className={`font-bold leading-tight text-white ${
                banner.small ? "mt-1 text-[clamp(0.7rem,3.2cqw,1rem)]" : "text-[clamp(1rem,5.4cqw,1.7rem)]"
              }`}
            >
              {banner.title}
            </div>
          </div>
        )}

        {screen === "idle" && (
          <Overlay tone="bg-black/60">
            <div className={`${HEAD} mb-1`}>King&rsquo;s Gambit</div>
            <div className="text-[clamp(10px,2.8cqw,14px)] text-accent-muted mb-5 touch-wide:mb-2 @max-[19rem]:mb-2">
              Every piece attacks the way it moves.
            </div>
            <button ref={playRef} {...buttonHover} onClick={() => start(1)} className={BTN_MAIN}>
              PLAY
            </button>
            <div className={`${HINT} mt-4 touch-wide:mt-2 @max-[19rem]:mt-2 text-center px-3 leading-relaxed`}>
              <span className="touch-ui:hidden">
                Arrows or WASD to move &middot; Space to fire &middot; P to pause
                <br />
                X fires the special you carry. With none left, hold X
              </span>
              <span className="hidden touch-ui:inline">
                Hold FIRE to shoot &middot; Tap the board to pause
                <br />
                SPECIAL fires what you carry. With none left, hold it
              </span>
              <br />
              to give up a life and clear the board.
            </div>
          </Overlay>
        )}

        {screen === "paused" && (
          <Overlay tone="bg-black/80">
            <div className={`${HEAD} mb-4 touch-wide:mb-2`}>Paused</div>
            <button {...buttonHover} onClick={() => resume(true)} className={BTN_MAIN}>
              RESUME
            </button>
            <div className={`${HINT} mt-3 touch-ui:hidden`}>P or Esc to resume</div>
          </Overlay>
        )}

        {screen === "over" && (
          <Overlay tone="bg-black/80">
            <div className={`${HEAD} mb-1 @max-[19rem]:mb-0`}>Game Over</div>
            <div className="text-sm touch-wide:text-xs @max-[19rem]:text-xs text-accent-muted">
              Score: <span className="text-accent font-mono">{result.score}</span>
            </div>
            {result.best && <div className="text-xs text-accent mt-1 @max-[19rem]:mt-0.5">New high score!</div>}
            <div className="mt-4 touch-wide:mt-2 @max-[19rem]:mt-2 flex flex-col items-center gap-2 touch-wide:gap-1.5">
              {reached > 1 && (
                <button {...buttonHover} onClick={() => startLocked(reached)} className={BTN_MAIN}>
                  CONTINUE FROM LEVEL {reached}
                </button>
              )}
              <button
                {...buttonHover}
                onClick={() => startLocked(1)}
                className={reached > 1 ? BTN_SIDE : BTN_MAIN}
              >
                NEW GAME
              </button>
            </div>
          </Overlay>
        )}

        {screen === "won" && (
          <Overlay tone="bg-black/80">
            <div className="text-[clamp(1.2rem,7cqw,2rem)] font-bold text-white mb-1">Checkmate</div>
            <div className="text-sm touch-wide:text-xs @max-[19rem]:text-xs text-accent-muted">
              Score: <span className="text-accent font-mono">{result.score}</span>
            </div>
            {result.best && <div className="text-xs text-accent mt-1">New high score!</div>}
            <button
              {...buttonHover}
              onClick={() => startLocked(1)}
              className={`${BTN_MAIN} mt-4 touch-wide:mt-2`}
            >
              PLAY AGAIN
            </button>
          </Overlay>
        )}
      </div>

      {/* Touch pads */}
      <div ref={padsRef} className={PADS}>
        <DPad
          className={DPAD_PLACE}
          onPress={(dir) => setPad(dir, true)}
          onRelease={(dir) => setPad(dir, false)}
          center={<div className="h-12 md:h-14 border border-border rounded opacity-30" />}
        />
        {/* The thumb rests on FIRE and rolls up to SPECIAL: raised and beside it
            below the board, stacked above it beside the board and on narrow
            phones, where SPECIAL would touch the d-pad's Right. */}
        <div className="flex items-end gap-2 max-[24rem]:flex-col max-[24rem]:items-center touch-wide:flex-col touch-wide:items-center touch-wide:col-start-3 touch-wide:row-start-2 touch-wide:self-center touch-wide:justify-self-start">
          <PadButton
            label="Special"
            onPress={() => setPad("special", true)}
            onRelease={() => setPad("special", false)}
            look="h-12 w-14 md:h-14 md:w-16 border-border rounded text-[9px] md:text-[10px] tracking-wider text-accent-muted active:bg-dark-tertiary active:text-white"
            className="mb-10 max-[24rem]:mb-0 touch-wide:mb-0"
          >
            SPECIAL
          </PadButton>
          <PadButton
            label="Fire"
            onPress={() => {
              setPad("fire", true);
              if (screenRef.current !== "playing" && screenRef.current !== "paused") primary();
            }}
            onRelease={() => {
              setPad("fire", false);
              // iOS counts the lifting of a finger as the gesture, not the touch
              unlockSound();
            }}
            look="h-16 w-20 md:h-20 md:w-24 border-accent rounded-full text-accent text-xs tracking-widest active:bg-accent active:text-black"
          >
            FIRE
          </PadButton>
        </div>
      </div>
    </div>
  );
}

function Overlay({ tone, children }) {
  return (
    <div className={`absolute inset-0 flex flex-col items-center justify-center ${tone}`}>
      {children}
    </div>
  );
}
