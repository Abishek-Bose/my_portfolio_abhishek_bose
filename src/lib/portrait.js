// The hero's particle portrait: Abishek's photo redrawn as points of light
// (src/components/HeroPortrait.js, mounted by HeroSection).
export const PORTRAIT = {
  // Head and chest, cut out of the original photo (transparent background),
  // 480x600. Only its opaque pixels become points.
  src: "/images/abishek-portrait.webp",
  // How far each pixel of the photo is from the camera (white = nearest), at
  // half the photo's size. Worked out from the photo with the Depth Anything
  // V2 model, so the face has its real shape when the head turns.
  depthSrc: "/images/abishek-portrait-depth.png",
  // Points per CSS pixel of the portrait's box. Point size is fixed in pixels
  // and the light adds up, so a small box needs fewer points or the face
  // washes out. Tuned on a 1536x864 desktop, whose 473x674 box holds 100,000.
  density: 0.31,
  minPoints: 15000,
  maxPoints: 100000,
  // Overall strength of the light. The portrait has its own column, so no
  // text sits on top of it.
  opacity: 0.9,
};

// How many points a box of this size (in CSS pixels) gets.
export function portraitPoints(width, height) {
  const n = Math.round(width * height * PORTRAIT.density);
  return Math.min(PORTRAIT.maxPoints, Math.max(PORTRAIT.minPoints, n));
}

// Whether this browser can draw the portrait at all. The test context is
// released straight away, so it does not count against the page's limit.
export function canUseWebGL() {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

// The photo's bytes, requested once per URL and shared by preloadPortrait and
// HeroPortrait, so the photo is downloaded only once. A failed request is
// forgotten, so a later mount tries again.
const photoRequests = new Map();
export function fetchPhoto(src) {
  let request = photoRequests.get(src);
  if (!request) {
    request = fetch(src).then((res) => {
      if (!res.ok) throw new Error(`photo: HTTP ${res.status}`);
      return res.blob();
    });
    request.catch(() => photoRequests.delete(src));
    photoRequests.set(src, request);
  }
  return request;
}

// Starts downloading the photo and its depth map, so they arrive alongside the
// portrait's code instead of after it. HeroPortrait then picks up the same
// requests.
export function preloadPortrait() {
  fetchPhoto(PORTRAIT.src).catch(() => {});
  fetchPhoto(PORTRAIT.depthSrc).catch(() => {});
}

// Runs `callback` once the page has finished loading and the browser is idle,
// so the portrait's code and photo start downloading only after the hero text
// has painted. Returns a function that cancels it.
export function afterLoadAndIdle(callback) {
  let cancelled = false;
  let idleId;
  let timer;
  const run = () => {
    if (cancelled) return;
    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(callback, { timeout: 2000 });
    } else {
      timer = window.setTimeout(callback, 200);
    }
  };
  if (document.readyState === "complete") run();
  else window.addEventListener("load", run, { once: true });
  return () => {
    cancelled = true;
    window.removeEventListener("load", run);
    if (idleId !== undefined) window.cancelIdleCallback(idleId);
    if (timer !== undefined) window.clearTimeout(timer);
  };
}
