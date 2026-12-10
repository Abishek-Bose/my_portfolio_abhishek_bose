"use client";

import { useEffect, useRef } from "react";
import { fetchPhoto } from "@/lib/portrait";

// The hero's particle portrait: the photo is sampled into a grid of points of
// light, each placed at its real depth from the photo's depth map. They fly in
// from a scattered cloud, breathe slightly, push away from the cursor or a
// finger, and the head turns towards it (or sways slowly without one), so the
// face shows its shape. Mounted by HeroSection once the page has loaded; see
// src/lib/portrait.js for the settings. Drawn with a small raw WebGL program,
// so no 3D library has to be downloaded.

const FOV = 42;
const CAMERA_Z = 265;
const NEAR = 0.1;
const FAR_PLANE = 1000;
// Height of the portrait in scene units, before it is fitted to its box. The
// camera sees about 203 units of height at the portrait's depth.
const WORLD_HEIGHT = 185;
// The portrait is fitted inside its box (like object-fit: contain), using this
// share of the box's height and width.
const FIT = 0.94;
// Building the points yields to the page after about this many milliseconds.
const SLICE_MS = 8;
// With the saver on, an assembled portrait that nothing touches is drawn at
// about 30 fps.
const IDLE_FRAME_MS = 30;
// After a finger lifts, the push and head turn stay where they were this long
// before easing out, so even a quick tap shows a reaction.
const TOUCH_HOLD_MS = 600;
// A lost WebGL context that is not restored within this time (the browser can
// block WebGL for the page) gives way to the static photo.
const RESTORE_WAIT_MS = 4000;
// Depth: the map's full range (black to white) spans this many scene units,
// and the face's own depth in the map (about 0.42) sits at the middle, so the
// head turns about the face.
const DEPTH_RANGE = 70;
const DEPTH_MIDDLE = 0.42;
// Without a depth map the old relief is used: brighter, more detailed areas
// come forward by up to this much.
const FLAT_RELIEF = 42;
// How far the head turns towards the cursor at the box's edges, in radians
// (about 20 degrees left and right, 10 up and down).
const TURN_Y = 0.35;
const TURN_X = 0.18;
// Without a pointer the head sways slowly (about 8 degrees, every 10 s).
const SWAY_Y = 0.14;
const SWAY_X = 0.035;
const SWAY_SPEED = 0.6;

const CONTEXT_ATTRS = {
  alpha: true,
  premultipliedAlpha: true,
  antialias: false,
  depth: false,
  stencil: false,
  powerPreference: "high-performance",
};

const VERTEX_SHADER = /* glsl */ `
  uniform mat4 projectionMatrix;
  uniform mat4 modelViewMatrix;
  uniform float uTime;
  uniform vec2 uMouseNdc;
  uniform float uPush;
  uniform float uTanHalfFov;
  uniform float uAspect;
  uniform float uCameraZ;
  uniform float uScale;
  uniform float uPixelRatio;
  uniform float uAssemble;
  uniform float uMotion;

  attribute vec3 position;
  attribute float aIntensity;
  attribute float aDepth;
  attribute vec3 aColor;
  attribute vec3 aScatterPos;
  attribute float aRandom;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;

    // The sculpted position: aDepth is how far the point sits in front of (or
    // behind) the face, in scene units.
    vec3 targetPos = position;
    targetPos.z += aDepth;
    // The photo already holds the real camera's perspective, so each point is
    // drawn in towards the middle by as much as its depth will enlarge it. At
    // rest the portrait matches the photo; turning shows the real shape.
    targetPos.xy *= 1.0 - targetPos.z * uScale / uCameraZ;

    // A slight breathing drift (off for reduced motion).
    targetPos.x += sin(uTime * 1.15 + aRandom * 6.2831) * 0.55 * uMotion;
    targetPos.y += cos(uTime * 1.05 + aRandom * 6.2831) * 0.55 * uMotion;
    targetPos.z += sin(uTime * 0.9 + aRandom * 6.2831) * 1.2 * uMotion;

    // From the scattered cloud into the portrait.
    vec3 pos = mix(aScatterPos, targetPos, uAssemble);

    // Points near the cursor are pushed outwards and towards the viewer. The
    // cursor is placed in the portrait's own space at this point's depth, so
    // the push stays centred on it however far forward the point sits.
    if (uPush > 0.001) {
      vec2 mouse = uMouseNdc * vec2(uTanHalfFov * uAspect, uTanHalfFov)
        * (uCameraZ - pos.z * uScale) / uScale;
      float dist = distance(pos.xy, mouse);
      float radius = 36.0;
      if (dist < radius) {
        float force = pow(1.0 - dist / radius, 2.0) * uPush;
        vec2 dir = normalize(pos.xy - mouse + vec2(0.0001));
        pos.xy += dir * force * 22.0;
        pos.z += force * 26.0;
      }
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Brighter points are drawn larger; nearer points larger still. The range
    // stays small so neighbouring points don't merge and blur the features.
    float pointSize = mix(1.0, 2.6, aIntensity);
    gl_PointSize = pointSize * uPixelRatio * (243.0 / -mvPosition.z);

    vAlpha = aIntensity * uAssemble;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif

  uniform float uOpacity;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha < 0.03) discard;

    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // A crisp core with a soft halo.
    float core = smoothstep(0.5, 0.05, d);
    float halo = exp(-d * 5.5);
    float alpha = (core * 0.65 + halo * 0.55) * vAlpha * uOpacity;

    gl_FragColor = vec4(vColor * 1.4, alpha);
  }
`;

const UNIFORMS = [
  "projectionMatrix",
  "modelViewMatrix",
  "uTime",
  "uMouseNdc",
  "uPush",
  "uTanHalfFov",
  "uAspect",
  "uCameraZ",
  "uScale",
  "uPixelRatio",
  "uAssemble",
  "uMotion",
  "uOpacity",
];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep = (x, lo, hi) => {
  const t = clamp((x - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Column-major 4x4 matrices, as WebGL expects them.
function perspective(out, fovDeg, aspect, near, far) {
  const f = 1 / Math.tan((fovDeg * Math.PI) / 360);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
}

// view * model, where model = rotateX(rx) * rotateY(ry) * scale(s) and the
// view moves the scene back by CAMERA_Z.
function modelView(out, rx, ry, s) {
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  out.fill(0);
  out[0] = cy * s;
  out[1] = sx * sy * s;
  out[2] = -cx * sy * s;
  out[4] = 0;
  out[5] = cx * s;
  out[6] = sx * s;
  out[8] = sy * s;
  out[9] = -sx * cy * s;
  out[10] = cx * cy * s;
  out[14] = -CAMERA_Z;
  out[15] = 1;
}

// Lets the page do other work between slices of a long task.
function yieldToMain() {
  if (typeof scheduler !== "undefined" && scheduler.yield) return scheduler.yield();
  return new Promise((resolve) => {
    if (typeof MessageChannel === "undefined") {
      setTimeout(resolve, 0);
      return;
    }
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(0);
  });
}

// Fetches and decodes the photo. createImageBitmap decodes it off the main
// thread, so sampling it afterwards is quick; an <img> drawn into a canvas
// would be decoded again, on the main thread. HeroSection has usually started
// the request already (preloadPortrait), and fetchPhoto shares it. `raw` keeps
// the stored values exactly (no colour management), as the depth map needs.
async function loadPhoto(src, raw = false) {
  const blob = await fetchPhoto(src);
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(
        blob,
        raw ? { colorSpaceConversion: "none", premultiplyAlpha: "none" } : undefined,
      );
    } catch {
      // Some browsers cannot make a bitmap from every format: use an <img>.
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Pixels more transparent than this in the cut-out get no point.
const MIN_ALPHA = 0.06;

// Draws the photo at gridW x gridH and returns its RGBA pixels.
function samplePixels(photo, gridW, gridH) {
  const canvas = document.createElement("canvas");
  canvas.width = gridW;
  canvas.height = gridH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(photo, 0, 0, gridW, gridH);
  return ctx.getImageData(0, 0, gridW, gridH).data;
}

function countSubject(data) {
  let n = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] / 255 > MIN_ALPHA) n++;
  return n;
}

// Turns the cut-out's pixels into the point attributes. Only the subject gets
// points, so the grid is refined until the subject alone holds about `count`.
// Works in slices of a few milliseconds and yields in between, so the page
// stays responsive; resolves to null if `isAlive()` turns false meanwhile.
// `depthMap` (optional) is sampled on the same grid for each point's depth.
async function buildPoints(photo, count, isAlive, depthMap) {
  let sliceStart = performance.now();
  // `due()` turns true once the current slice has had its time; `pause()`
  // then yields to the page and says whether to carry on.
  const due = () => performance.now() - sliceStart > SLICE_MS;
  const pause = async () => {
    await yieldToMain();
    sliceStart = performance.now();
    return isAlive();
  };

  const aspect = photo.width / photo.height;
  let gridH = Math.round(Math.sqrt(count / aspect));
  let gridW = Math.round(gridH * aspect);
  let data = samplePixels(photo, gridW, gridH);
  if (!data) throw new Error("no 2d context");
  const firstCount = countSubject(data);
  if (firstCount > 0 && firstCount < count * 0.9) {
    if (due() && !(await pause())) return null;
    const k = Math.sqrt(count / firstCount);
    gridH = Math.round(gridH * k);
    gridW = Math.round(gridW * k);
    data = samplePixels(photo, gridW, gridH);
    if (!data) throw new Error("no 2d context");
  }
  const pixels = gridW * gridH;
  const total = countSubject(data);
  // The depth map is smaller than the photo; drawing it onto the same grid
  // scales it smoothly. It is grey, so its red channel is the depth.
  const depthData = depthMap ? samplePixels(depthMap, gridW, gridH) : null;
  if (due() && !(await pause())) return null;

  // Luminance once per pixel, so the edge detection below only reads it.
  const lumMap = new Float32Array(pixels);
  for (let y = 0; y < gridH; y++) {
    for (let p = y * gridW, end = p + gridW; p < end; p++) {
      const i = p * 4;
      lumMap[p] = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
    }
    if (due() && !(await pause())) return null;
  }
  const lumAt = (x, y) =>
    lumMap[clamp(y, 0, gridH - 1) * gridW + clamp(x, 0, gridW - 1)];

  const positions = new Float32Array(total * 3);
  const scatter = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  const intensities = new Float32Array(total);
  const depths = new Float32Array(total);
  const randoms = new Float32Array(total);

  const worldWidth = WORLD_HEIGHT * aspect;

  let ptr = 0;
  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const i = (y * gridW + x) * 4;
      const alpha = data[i + 3] / 255;
      if (alpha <= MIN_ALPHA) continue;
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const lum = lumMap[y * gridW + x];

      // Sobel edges pick out the face, lapels, headphones and lanyard.
      const gx =
        -lumAt(x - 1, y - 1) +
        lumAt(x + 1, y - 1) -
        2 * lumAt(x - 1, y) +
        2 * lumAt(x + 1, y) -
        lumAt(x - 1, y + 1) +
        lumAt(x + 1, y + 1);
      const gy =
        -lumAt(x - 1, y - 1) -
        2 * lumAt(x, y - 1) -
        lumAt(x + 1, y - 1) +
        lumAt(x - 1, y + 1) +
        2 * lumAt(x, y + 1) +
        lumAt(x + 1, y + 1);
      const edge = Math.min(1, Math.sqrt(gx * gx + gy * gy) * 1.8);

      // Normalised coordinates, -0.5 to 0.5.
      const u = x / gridW - 0.5;
      const v = 0.5 - y / gridH;

      // Brightness follows the photo's own light and shade, so the eyes, brows
      // and beard stay darker than the skin and the face reads clearly. A floor
      // keeps the dark blazer and hair visible as a silhouette, and edges get
      // a lift so the outlines stay crisp. The cut-out's alpha fades the
      // softened edges of the crop.
      const tone = Math.pow(lum, 0.85);
      const shade = 0.14 + tone * 0.86;
      intensities[ptr] = Math.min(1, shade * 0.78 + edge * 0.25) * alpha;

      depths[ptr] = depthData
        ? (depthData[i] / 255 - DEPTH_MIDDLE) * DEPTH_RANGE
        : (lum * 0.55 + edge * 0.45) * alpha * FLAT_RELIEF;

      const jitterX = (Math.random() - 0.5) * (worldWidth / gridW) * 0.8;
      const jitterY = (Math.random() - 0.5) * (WORLD_HEIGHT / gridH) * 0.8;
      positions[ptr * 3] = u * worldWidth + jitterX;
      positions[ptr * 3 + 1] = v * WORLD_HEIGHT + jitterY;
      positions[ptr * 3 + 2] = 0;

      // The cloud each point flies in from.
      scatter[ptr * 3] = (Math.random() - 0.5) * 420;
      scatter[ptr * 3 + 1] = (Math.random() - 0.5) * 420;
      scatter[ptr * 3 + 2] = (Math.random() - 0.5) * 300;

      // The photo's own colours, lifted a little, so skin stays natural. Strong
      // outlines in the darkest areas (hair, headphones, blazer) glow brand
      // green; the face's own shadows (eyes, brows) stay natural.
      const green = smoothstep(edge, 0.4, 0.9) * (1 - smoothstep(lum, 0.12, 0.3));
      colors[ptr * 3] = lerp(Math.min(1, r * 1.1 + 0.06), 0.34, green);
      colors[ptr * 3 + 1] = lerp(Math.min(1, g * 1.1 + 0.08), 0.76, green);
      colors[ptr * 3 + 2] = lerp(Math.min(1, b * 1.05 + 0.08), 0.13, green);

      randoms[ptr] = Math.random();
      ptr++;
    }
    if (due() && !(await pause())) return null;
  }

  return {
    arrays: { position: positions, aScatterPos: scatter, aColor: colors, aIntensity: intensities, aDepth: depths, aRandom: randoms },
    sizes: { position: 3, aScatterPos: 3, aColor: 3, aIntensity: 1, aDepth: 1, aRandom: 1 },
    count: ptr,
    worldWidth,
  };
}

/**
 * Fills its positioned parent. Calls onError (and draws nothing more) if WebGL
 * is unavailable, a shader fails, the photo cannot be loaded, or a lost WebGL
 * context does not come back.
 *
 * @param {string} src photo URL
 * @param {string} [depthSrc] depth map URL (white = nearest); without it, or
 *   if it fails to load, the portrait uses its flat relief
 * @param {number} points roughly how many points to sample
 * @param {boolean} saver phones and touch-first screens: draw at about 30 fps
 *   while nothing touches the portrait (it reacts to a mouse, pen or finger
 *   on every device)
 * @param {boolean} still reduced motion: the finished portrait, drawn once
 * @param {number} opacity overall strength of the light, 0-1
 * @param {() => void} onReady called once the first frame with points is drawn
 * @param {() => void} onError called once if the portrait cannot be drawn
 */
export default function HeroPortrait({
  src,
  depthSrc,
  points,
  saver = false,
  still = false,
  opacity = 1,
  onReady,
  onError,
}) {
  const containerRef = useRef(null);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onReadyRef.current = onReady;
    onErrorRef.current = onError;
  }, [onReady, onError]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let failed = false;
    let raf = 0;
    let onScreen = true;
    let lost = false;
    let readyCalled = false;
    let lastTime = 0;
    let restoreTimer = 0;

    const canvas = document.createElement("canvas");
    canvas.style.display = "block";
    const gl =
      canvas.getContext("webgl2", CONTEXT_ATTRS) || canvas.getContext("webgl", CONTEXT_ATTRS);

    // State of the drawn scene.
    let program = null;
    let programOk = false; // linked, and its locations looked up
    let loc = {};
    let attribLoc = {};
    let buffers = {};
    let model = null; // the kept point arrays, so buffers can be re-created
    let scale = 1;
    let aspect = 1;
    let dpr = 1;
    let assemble = still ? 1 : 0;
    let rotX = 0;
    let rotY = 0;
    let push = 0;
    const mouseNdc = { x: 0, y: 0 };
    const pointer = { x: 0, y: 0, has: false, left: false };
    // One finger: where it is, whether it is down, and, once it lifts, until
    // when the effect is held and where on the portrait.
    const touch = { x: 0, y: 0, active: false, holdUntil: 0, holdNdc: null };
    const projection = new Float32Array(16);
    const modelViewMat = new Float32Array(16);

    const fail = () => {
      if (failed || cancelled) return;
      failed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      window.clearTimeout(restoreTimer);
      canvas.remove();
      onErrorRef.current?.();
    };

    const markReady = () => {
      if (readyCalled) return;
      readyCalled = true;
      onReadyRef.current?.();
    };

    if (!gl) {
      fail();
      return () => {
        cancelled = true;
      };
    }
    container.appendChild(canvas);

    const compile = (type, source) => {
      const shader = gl.createShader(type);
      if (shader) {
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
      }
      return shader;
    };

    // Starts compiling and linking the program. Nothing is asked of it yet, so
    // the GPU process compiles while the page goes on (see checkProgram).
    const startProgram = () => {
      programOk = false;
      const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      program = vs && fs ? gl.createProgram() : null;
      if (program) {
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);
      }
      // Deleted shaders live on while attached, until the program goes.
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      gl.flush();
    };

    // Whether the program linked (a shader that fails to compile fails the
    // link too); looks up its uniforms the first time. Reading the status waits
    // for the compiler, so it is asked only once the points are built.
    const checkProgram = () => {
      if (programOk) return true;
      if (!program || !gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
      loc = {};
      for (const name of UNIFORMS) loc[name] = gl.getUniformLocation(program, name);
      programOk = true;
      return true;
    };

    // Uploads each attribute to its own buffer.
    const createBuffers = () => {
      buffers = {};
      attribLoc = {};
      for (const name of Object.keys(model.arrays)) {
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, model.arrays[name], gl.STATIC_DRAW);
        buffers[name] = buffer;
        attribLoc[name] = gl.getAttribLocation(program, name);
      }
    };

    const releaseGl = () => {
      for (const name of Object.keys(buffers)) gl.deleteBuffer(buffers[name]);
      buffers = {};
      if (program) gl.deleteProgram(program);
      program = null;
      programOk = false;
    };

    // Scene units visible at the portrait's depth.
    const tanHalfFov = Math.tan(((FOV / 2) * Math.PI) / 180);
    const visibleHeight = () => 2 * CAMERA_Z * tanHalfFov;

    const fit = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      aspect = w / h;
      perspective(projection, FOV, aspect, NEAR, FAR_PLANE);
      if (model) {
        const vh = visibleHeight();
        const vw = vh * aspect;
        scale = Math.min((vh * FIT) / WORLD_HEIGHT, (vw * FIT) / model.worldWidth);
      }
    };

    const draw = (now) => {
      if (!model || !programOk || lost || failed) return;
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
      gl.useProgram(program);

      modelView(modelViewMat, rotX, rotY, scale);
      gl.uniformMatrix4fv(loc.projectionMatrix, false, projection);
      gl.uniformMatrix4fv(loc.modelViewMatrix, false, modelViewMat);
      gl.uniform1f(loc.uTime, still ? 0 : now / 1000);
      gl.uniform2f(loc.uMouseNdc, mouseNdc.x, mouseNdc.y);
      gl.uniform1f(loc.uPush, push);
      gl.uniform1f(loc.uTanHalfFov, tanHalfFov);
      gl.uniform1f(loc.uAspect, aspect);
      gl.uniform1f(loc.uCameraZ, CAMERA_Z);
      gl.uniform1f(loc.uScale, scale);
      gl.uniform1f(loc.uPixelRatio, dpr);
      gl.uniform1f(loc.uAssemble, assemble);
      gl.uniform1f(loc.uMotion, still ? 0 : 1);
      gl.uniform1f(loc.uOpacity, opacity);

      for (const name of Object.keys(buffers)) {
        const a = attribLoc[name];
        if (a < 0) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name]);
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, model.sizes[name], gl.FLOAT, false, 0, 0);
      }
      gl.drawArrays(gl.POINTS, 0, model.count);
    };

    const toNdc = (x, y, rect) => ({
      x: ((x - rect.left) / rect.width) * 2 - 1,
      y: -((y - rect.top) / rect.height) * 2 + 1,
    });
    const insideBox = (x, y, rect) =>
      rect.width > 0 &&
      rect.height > 0 &&
      x >= rect.left &&
      x <= rect.right &&
      y >= rect.top &&
      y <= rect.bottom;

    // Where the pointer or finger is over the box, from its last known
    // position, so that scrolling under a resting mouse is handled too.
    const updatePointer = (dt, now) => {
      let target = null;
      const live = touch.active ? touch : pointer.has && !pointer.left ? pointer : null;
      if (live) {
        const rect = container.getBoundingClientRect();
        if (insideBox(live.x, live.y, rect)) target = toNdc(live.x, live.y, rect);
      } else if (now < touch.holdUntil) {
        // A lifted finger: stay with the spot on the portrait where it lifted.
        // The page position is not read again, so scrolling on does not drag
        // the effect across the face.
        target = touch.holdNdc;
      }
      const ease = 1 - Math.pow(1 - 0.12, dt * 60);
      if (target) {
        const follow = push < 0.01 ? 1 : ease;
        mouseNdc.x = lerp(mouseNdc.x, target.x, follow);
        mouseNdc.y = lerp(mouseNdc.y, target.y, follow);
      }
      // Ease the strength in and out; the last position is kept while it fades.
      push = lerp(push, target ? 1 : 0, ease);
      if (push < 0.002 && !target) push = 0;
    };

    const frame = (now) => {
      raf = 0;
      if (cancelled || failed || lost || !onScreen) return;
      // Only the push counts here: a finger elsewhere on the page, scrolling it,
      // is no reason to draw more often. One on the portrait is picked up by the
      // next idle frame.
      if (saver && push === 0 && assemble > 0.995 && lastTime && now - lastTime < IDLE_FRAME_MS) {
        raf = requestAnimationFrame(frame);
        return;
      }
      const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.1) : 0;
      lastTime = now;

      // Assemble over roughly two seconds, frame-rate independent.
      assemble = lerp(assemble, 1, 1 - Math.pow(1 - 0.035, dt * 60));

      updatePointer(dt, now);
      // Turn towards the cursor or finger, more the nearer it is to the box's
      // edges.
      let aimY = mouseNdc.x * TURN_Y * push;
      let aimX = -mouseNdc.y * TURN_X * push;
      // Without a pointer the head sways slowly, so the face's depth still
      // shows; the pointer or finger takes over as it arrives.
      const idle = 1 - push;
      const t = now / 1000;
      aimY += Math.sin(t * SWAY_SPEED) * SWAY_Y * idle;
      aimX += Math.sin(t * SWAY_SPEED * 0.63) * SWAY_X * idle;
      const turn = 1 - Math.pow(1 - 0.06, dt * 60);
      rotY = lerp(rotY, aimY, turn);
      rotX = lerp(rotX, aimX, turn);

      draw(now);
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (still || raf || cancelled || failed || lost || !onScreen || !model) return;
      lastTime = 0;
      raf = requestAnimationFrame(frame);
    };

    // A mouse or pen. A finger is handled by the touch events below.
    const onPointerMove = (e) => {
      if (e.pointerType === "touch") return;
      touch.active = false;
      touch.holdUntil = 0;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.has = true;
      pointer.left = false;
    };
    const onPointerOut = (e) => {
      if (e.pointerType === "touch") return;
      if (!e.relatedTarget) pointer.left = true;
    };

    // A finger uses touch events, not pointer events: the browser cancels the
    // pointer as soon as a vertical drag becomes a scroll, while touchmove
    // keeps coming, so the face keeps following during a scroll. They are
    // passive and never prevent the default, so the page scrolls as usual.
    // One finger only: a second finger (a pinch) lets go.
    const letGo = () => {
      touch.active = false;
      touch.holdUntil = 0;
    };
    const onTouchStart = (e) => {
      if (e.touches.length !== 1) {
        letGo();
        return;
      }
      touch.x = e.touches[0].clientX;
      touch.y = e.touches[0].clientY;
      touch.active = true;
      touch.holdUntil = 0;
      // A mouse that is also attached waits until it moves again.
      pointer.left = true;
    };
    const onTouchMove = (e) => {
      if (e.touches.length !== 1) {
        letGo();
        return;
      }
      if (!touch.active) return;
      touch.x = e.touches[0].clientX;
      touch.y = e.touches[0].clientY;
    };
    const onTouchEnd = (e) => {
      if (!touch.active) return;
      touch.active = false;
      // Another finger still down (end of a pinch): no hold.
      if (e.touches.length > 0) return;
      const rect = container.getBoundingClientRect();
      if (!insideBox(touch.x, touch.y, rect)) return;
      touch.holdUntil = performance.now() + TOUCH_HOLD_MS;
      touch.holdNdc = toNdc(touch.x, touch.y, rect);
    };
    if (!still) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      document.addEventListener("pointerout", onPointerOut);
      window.addEventListener("touchstart", onTouchStart, { passive: true });
      window.addEventListener("touchmove", onTouchMove, { passive: true });
      window.addEventListener("touchend", onTouchEnd, { passive: true });
      window.addEventListener("touchcancel", letGo, { passive: true });
    }

    const onContextLost = (e) => {
      e.preventDefault();
      lost = true;
      programOk = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      window.clearTimeout(restoreTimer);
      restoreTimer = window.setTimeout(fail, RESTORE_WAIT_MS);
    };
    const onContextRestored = () => {
      window.clearTimeout(restoreTimer);
      if (cancelled || failed) return;
      lost = false;
      // The old program and buffers went with the lost context.
      startProgram();
      if (!checkProgram()) {
        // Lost again already: wait for the next restore (or the timer).
        if (!gl.isContextLost()) fail();
        return;
      }
      fit();
      if (model) {
        createBuffers();
        draw(performance.now());
        markReady();
        start();
      }
    };
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);

    startProgram();

    const resizeObserver = new ResizeObserver(() => {
      fit();
      draw(performance.now());
    });
    resizeObserver.observe(container);

    // Stop drawing while the hero is scrolled out of view. Several records can
    // queue up before the callback runs; the last one is the current state.
    const visibilityObserver = new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (onScreen) {
        start();
      } else if (saver) {
        // Scrolling away with a finger on the portrait is normal on a phone.
        // Nothing eases while drawing is stopped, so let go here, or the face
        // would still be pushed when the visitor comes back.
        push = 0;
        touch.holdUntil = 0;
      }
    });
    visibilityObserver.observe(container);

    fit();

    (async () => {
      let photo = null;
      let depthMap = null;
      try {
        // Both download at once, and both are waited for, so the finally
        // below closes whichever bitmap arrived even if the other failed. A
        // depth map that fails only loses the depth.
        const [photoLoad, depthLoad] = await Promise.allSettled([
          loadPhoto(src),
          depthSrc ? loadPhoto(depthSrc, true) : null,
        ]);
        if (depthLoad.status === "fulfilled") depthMap = depthLoad.value;
        if (photoLoad.status === "rejected") throw photoLoad.reason;
        photo = photoLoad.value;
        if (cancelled || failed) return;
        const built = await buildPoints(photo, points, () => !cancelled && !failed, depthMap);
        if (!built || cancelled || failed) return;
        model = built;
        // While the context is lost, onContextRestored draws instead. The
        // context can be lost before its event has arrived, so ask it too.
        if (!lost && !gl.isContextLost()) {
          if (!checkProgram()) {
            fail();
            return;
          }
          createBuffers();
          fit();
          draw(performance.now());
          markReady();
        }
        start();
      } catch {
        fail();
      } finally {
        photo?.close?.();
        depthMap?.close?.();
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(restoreTimer);
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerout", onPointerOut);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", letGo);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      releaseGl();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, [src, depthSrc, points, saver, still, opacity]);

  return <div ref={containerRef} className="absolute inset-0" aria-hidden="true" />;
}
