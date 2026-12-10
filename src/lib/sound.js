"use client";

import { BOSS_NAMES } from "./kingsGambit/config";

let audioCtx = null;
let muted = false;
let initialized = false;

const getCtx = () => {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  // "suspended" before the first tap, "interrupted" on iOS after a call or a
  // trip to another app
  if (audioCtx.state !== "running") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
};

// iOS lets sound begin only from inside a tap or key handler. A game whose sounds
// all come from its animation loop calls this from the handler that starts it.
export const unlockSound = () => {
  if (!isMuted()) getCtx();
};

const loadMutedPref = () => {
  if (initialized) return;
  if (typeof window !== "undefined") {
    muted = localStorage.getItem("sound-muted") === "1";
  }
  initialized = true;
};

export const isMuted = () => {
  loadMutedPref();
  return muted;
};

// Lets React subscribe to the mute flag via useSyncExternalStore instead of
// mirroring it into component state after mount.
const muteListeners = new Set();

export const subscribeMuted = (onChange) => {
  muteListeners.add(onChange);
  return () => muteListeners.delete(onChange);
};

export const getMutedServerSnapshot = () => false;

export const setMuted = (m) => {
  muted = !!m;
  initialized = true;
  if (typeof window !== "undefined") {
    localStorage.setItem("sound-muted", muted ? "1" : "0");
  }
  muteListeners.forEach((fn) => fn());
};

const play = ({ freq, duration, type = "sine", volume = 0.08, sweepTo = null }) => {
  if (isMuted()) return;
  const ctx = getCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  const t0 = ctx.currentTime;
  osc.frequency.setValueAtTime(freq, t0);
  if (sweepTo !== null) {
    osc.frequency.exponentialRampToValueAtTime(sweepTo, t0 + duration);
  }
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration);
};

const sequence = (notes, { type = "triangle", volume = 0.08, step = 0.1, noteDur = 0.25, delay = 0 } = {}) => {
  if (isMuted()) return;
  const ctx = getCtx();
  if (!ctx) return;
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = ctx.currentTime + delay + i * step;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + noteDur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + noteDur);
  });
};

const noiseBurst = ({ duration = 0.4, volume = 0.3, lowpass = 800 }) => {
  if (isMuted()) return;
  const ctx = getCtx();
  if (!ctx) return;
  const bufSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 2);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = lowpass;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start();
};

// --- Snake ---
export const sEat = () =>
  play({ freq: 660, duration: 0.12, type: "square", volume: 0.08 });
export const sDie = () =>
  play({ freq: 440, sweepTo: 110, duration: 0.45, type: "sawtooth", volume: 0.1 });

// --- 2048 ---
export const sSlide = () =>
  play({ freq: 220, duration: 0.06, type: "sine", volume: 0.05 });
export const sMerge = (value = 4) => {
  const base = 330;
  const freq = base * Math.pow(1.08, Math.log2(value));
  play({ freq, duration: 0.18, type: "triangle", volume: 0.1 });
};
export const s2048Lose = () => sequence([392, 330, 262], { type: "triangle", step: 0.13, noteDur: 0.28, volume: 0.08 });
export const s2048Win = () => sequence([523, 659, 784, 1047], { type: "triangle", step: 0.1, noteDur: 0.3, volume: 0.09 });

// --- King's Gambit ---
// Short, low effects. The shot repeats five times a second, so it is the
// quietest thing here. Hits and kills come in crowds, so they are throttled
// and skipped when other voices are already sounding.
const KG_LAST_BOSS = BOSS_NAMES[BOSS_NAMES.length - 1];
const kgRecent = [];
const kgLast = {};

// Whether a sound may start now. `gap` is the least time (ms) between two of
// the same name; `minor` sounds also give way when three have just started.
const kgAllow = (name, gap, minor) => {
  const now = performance.now();
  if (now - (kgLast[name] ?? -1e9) < gap) return false;
  while (kgRecent.length && now - kgRecent[0] > 120) kgRecent.shift();
  if (minor && kgRecent.length >= 3) return false;
  kgLast[name] = now;
  kgRecent.push(now);
  return true;
};

const kgSounds = {
  shot: () => play({ freq: 880, sweepTo: 640, duration: 0.05, type: "sine", volume: 0.012 }),
  // The other side's shots: lower than anything of the player's, and soft.
  enemyShot: () => play({ freq: 210, sweepTo: 150, duration: 0.09, type: "triangle", volume: 0.03 }),
  heavyShot: () => play({ freq: 130, sweepTo: 70, duration: 0.22, type: "triangle", volume: 0.08 }),
  hit: () => play({ freq: 520, sweepTo: 340, duration: 0.05, type: "triangle", volume: 0.03 }),
  kill: () => {
    noiseBurst({ duration: 0.16, volume: 0.07, lowpass: 1400 });
    play({ freq: 280, sweepTo: 110, duration: 0.16, type: "triangle", volume: 0.07 });
  },
  playerHit: () => {
    noiseBurst({ duration: 0.35, volume: 0.22, lowpass: 450 });
    play({ freq: 190, sweepTo: 55, duration: 0.35, type: "sawtooth", volume: 0.09 });
  },
  block: () => sequence([1568, 2093], { type: "square", step: 0.04, noteDur: 0.08, volume: 0.035 }),
  pickup: () => sequence([587, 784, 988], { type: "triangle", step: 0.06, noteDur: 0.16, volume: 0.07 }),
  crown: () => sequence([523, 659, 784, 1047, 1319], { type: "triangle", step: 0.07, noteDur: 0.22, volume: 0.07 }),
  fork: () => play({ freq: 280, sweepTo: 920, duration: 0.2, type: "sawtooth", volume: 0.05 }),
  skewer: () => {
    play({ freq: 1500, sweepTo: 120, duration: 0.45, type: "sawtooth", volume: 0.06 });
    noiseBurst({ duration: 0.25, volume: 0.06, lowpass: 3000 });
  },
  castle: () => sequence([196, 294, 392], { type: "triangle", step: 0.07, noteDur: 0.38, volume: 0.09 }),
  gambit: () => {
    noiseBurst({ duration: 0.7, volume: 0.3, lowpass: 320 });
    sequence([392, 294, 196, 98], { type: "sawtooth", step: 0.09, noteDur: 0.3, volume: 0.08 });
  },
  promote: () => sequence([262, 311, 392, 523], { type: "square", step: 0.09, noteDur: 0.18, volume: 0.04 }),
  land: () => play({ freq: 120, sweepTo: 60, duration: 0.1, type: "sine", volume: 0.07 }),
  bossArrives: () => {
    play({ freq: 80, sweepTo: 52, duration: 0.9, type: "sawtooth", volume: 0.1 });
    sequence([110, 110, 98], { type: "triangle", step: 0.3, noteDur: 0.45, volume: 0.09 });
  },
  check: () => sequence([880, 1175, 880, 1175], { type: "sine", step: 0.11, noteDur: 0.2, volume: 0.08 }),
  bossDown: () => {
    noiseBurst({ duration: 0.9, volume: 0.3, lowpass: 600 });
    sequence([392, 330, 262, 196, 131], { type: "sawtooth", step: 0.1, noteDur: 0.3, volume: 0.07 });
  },
  // it arrives together with bossDown, so it waits for that phrase to end
  levelClear: () => sequence([392, 494, 587, 784], { type: "triangle", step: 0.1, noteDur: 0.3, volume: 0.09, delay: 0.75 }),
  over: () => sequence([330, 262, 196, 131], { type: "sawtooth", step: 0.18, noteDur: 0.36, volume: 0.09 }),
  checkmate: () =>
    sequence([392, 523, 659, 784, 1047, 784, 1047], { type: "triangle", step: 0.12, noteDur: 0.42, volume: 0.09 }),
};

// name, least gap between repeats in ms, and whether a crowd may drop it
const KG_RULES = {
  shot: [120, true],
  enemyShot: [140, true],
  heavyShot: [140, true],
  hit: [50, true],
  kill: [60, true],
  land: [120, true],
  block: [80, true],
  playerHit: [200, false],
  pickup: [100, false],
};

const kgPlay = (name) => {
  const rule = KG_RULES[name];
  if (!kgAllow(name, rule ? rule[0] : 150, rule ? rule[1] : false)) return;
  kgSounds[name]();
};

// One engine event in, the matching effect out.
export const playGambitEvent = (e) => {
  switch (e.type) {
    case "shoot": return kgPlay("shot");
    case "enemyShoot": return kgPlay(e.kind === "heavy" ? "heavyShot" : "enemyShot");
    case "hit": return kgPlay(e.blocked ? "block" : "hit");
    case "kill": return e.piece && e.piece.boss ? undefined : kgPlay("kill");
    case "playerHit": return kgPlay("playerHit");
    case "castleBlock": return kgPlay("block");
    case "pickup": return kgPlay(e.kind === "crown" ? "crown" : "pickup");
    case "special": return kgPlay(e.kind);
    case "gambit": return kgPlay("gambit");
    case "promote": return kgPlay("promote");
    case "knightLand": return kgPlay("land");
    case "bossStart": return kgPlay("bossArrives");
    case "check": return kgPlay("check");
    case "bossDown": return kgPlay(e.name === KG_LAST_BOSS ? "checkmate" : "bossDown");
    // the last level ends on the checkmate tune alone
    case "levelClear": return e.level < BOSS_NAMES.length ? kgPlay("levelClear") : undefined;
    case "over": return kgPlay("over");
    default: return undefined;
  }
};

// --- Minesweeper ---
export const sReveal = () =>
  play({ freq: 880, duration: 0.04, type: "square", volume: 0.04 });
export const sFlag = () =>
  play({ freq: 550, duration: 0.08, type: "triangle", volume: 0.07 });
export const sBoom = () => noiseBurst({ duration: 0.5, volume: 0.35, lowpass: 700 });
export const sMineWin = () => sequence([523, 659, 784, 1047], { type: "sine", step: 0.1, noteDur: 0.3, volume: 0.09 });

// --- Chess ---
// A quiet wooden tap for a move, a duller knock with more air for a capture.
export const sChessMove = () => {
  play({ freq: 210, sweepTo: 150, duration: 0.07, type: "sine", volume: 0.1 });
  noiseBurst({ duration: 0.04, volume: 0.1, lowpass: 2200 });
};
export const sChessCapture = () => {
  play({ freq: 170, sweepTo: 80, duration: 0.12, type: "triangle", volume: 0.12 });
  noiseBurst({ duration: 0.12, volume: 0.22, lowpass: 1400 });
};
export const sChessCheck = () =>
  sequence([620, 830], { type: "triangle", step: 0.07, noteDur: 0.14, volume: 0.09 });
// Two taps, the king's and then the rook's.
export const sChessCastle = () =>
  sequence([196, 262], { type: "sine", step: 0.09, noteDur: 0.1, volume: 0.1 });
export const sChessPromote = () =>
  sequence([392, 523, 659, 784], { type: "triangle", step: 0.07, noteDur: 0.2, volume: 0.08 });
// outcome: "win" climbs, "lose" falls, "draw" settles on one note twice.
export const sChessEnd = (outcome) => {
  if (outcome === "win") {
    sequence([523, 659, 784, 1047], { type: "triangle", step: 0.1, noteDur: 0.3, volume: 0.09 });
  } else if (outcome === "lose") {
    sequence([392, 330, 262, 196], { type: "triangle", step: 0.14, noteDur: 0.3, volume: 0.08 });
  } else {
    sequence([440, 440], { type: "sine", step: 0.16, noteDur: 0.3, volume: 0.08 });
  }
};
