"use client";

import { useEffect, useRef, useState } from "react";
import {
  VISITORS_ENDPOINT,
  VISITOR_ID_STORAGE_KEY,
  VISITORS_POLL_MS,
  isVisitorId,
} from "@/lib/visitors";

// The footer remounts on every client-side navigation, but a tab should only
// record its visit once, and the count should not blink out while the new
// footer refetches. Module state survives those remounts.
let visitRecorded = false;
let lastCount = null;
let memoryId = null;

// Longest wait between retries while requests keep failing.
const MAX_RETRY_MS = 5 * 60_000;

function makeId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Older browsers: build a v4 UUID from random bytes.
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (n) => n.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function getVisitorId() {
  let id = null;
  try {
    id = localStorage.getItem(VISITOR_ID_STORAGE_KEY);
  } catch {
    // Storage can throw in strict privacy modes; fall through to memory.
  }
  if (isVisitorId(id)) return id;
  if (isVisitorId(memoryId)) return memoryId;
  id = makeId();
  memoryId = id;
  try {
    localStorage.setItem(VISITOR_ID_STORAGE_KEY, id);
  } catch {
    // Storage is blocked, so this id lasts only until the page reloads and a
    // reload counts as a new visitor. Rare enough to accept.
  }
  return id;
}

function format(count) {
  return String(count).padStart(4, "0");
}

export default function VisitorCount({ className = "" }) {
  const ref = useRef(null);
  const [count, setCount] = useState(lastCount);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const node = ref.current;
    let timer = null;
    let controller = null;
    let busy = false;
    let stopped = false;
    let onScreen = false;
    let lastFetch = 0;
    let failures = 0;

    // Refresh every VISITORS_POLL_MS while the tab is visible and the line is
    // on screen; nobody sees it otherwise, and a tab left open at the top of a
    // page should not cost a request every few seconds. Until a first count
    // arrives it keeps trying either way, since that request records the visit.
    // Each failure in a row doubles the wait, up to MAX_RETRY_MS, so open tabs
    // do not keep hitting a backend that is down.
    const schedule = () => {
      clearTimeout(timer);
      if (stopped || document.visibilityState !== "visible") return;
      if (!onScreen && lastCount !== null) return;
      const interval = Math.min(VISITORS_POLL_MS * 2 ** failures, MAX_RETRY_MS);
      const wait = Math.max(0, lastFetch + interval - Date.now());
      timer = setTimeout(tick, wait);
    };

    async function tick() {
      if (busy || stopped) return;
      busy = true;
      lastFetch = Date.now();
      controller = new AbortController();
      try {
        const init = { cache: "no-store", signal: controller.signal };
        let res;
        if (!visitRecorded) {
          res = await fetch(VISITORS_ENDPOINT, {
            ...init,
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: getVisitorId() }),
          });
        } else {
          res = await fetch(VISITORS_ENDPOINT, init);
        }
        const data = res.ok ? await res.json() : null;
        if (stopped) return;
        if (data && Number.isInteger(data.count) && data.count >= 0) {
          visitRecorded = true;
          // The set only grows, so a lower number is a stale cached read.
          lastCount = Math.max(lastCount ?? 0, data.count);
          setCount(lastCount);
          setFailed(false);
          failures = 0;
        } else {
          setFailed(true);
          failures += 1;
        }
      } catch {
        // Offline: keep the count on screen. Our own aborts are not failures.
        if (!stopped && !controller.signal.aborted) {
          setFailed(true);
          failures += 1;
        }
      } finally {
        busy = false;
        schedule();
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        schedule();
      } else {
        clearTimeout(timer);
        controller?.abort();
      }
    };

    const observer = new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      schedule();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange", onVisibility);
    schedule();

    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // While the first request is pending the line keeps its space invisibly, so
  // the footer does not jump. If it failed there is nothing true to show, so
  // the line leaves the layout (padding included) until a later poll works.
  const shown = count !== null;
  const value = shown ? count : 0;

  return (
    <p
      ref={ref}
      hidden={!shown && failed}
      aria-hidden={shown ? undefined : true}
      className={`text-xs uppercase tracking-widest text-[#5f6368] ${className}`}
      style={shown ? undefined : { visibility: "hidden" }}
    >
      This site has{" "}
      <span className="font-mono tabular-nums text-ink">{format(value)}</span>{" "}
      unique {value === 1 ? "visitor" : "visitors"}
    </p>
  );
}
