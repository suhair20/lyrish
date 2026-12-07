/**
 * Real-time 3D clothes rail for the hanging collection (plain three.js, loaded on demand).
 *
 * Each garment is a closed, rounded body built from its product photos:
 * - Front photo: the studio background is flood-filled away. Every row of the silhouette
 *   becomes a rounded cross-section, so the dress has a chest, sides and a hem with depth,
 *   plus soft folds in the skirt.
 * - Side photo (optional): its silhouette gives the real depth of every row, and its pixels
 *   cover the sides as the dress turns.
 * - Back photo (optional): covers the back.
 * Without those photos, the depth comes from the width (a dress hangs about 40 % as deep as
 * it is wide).
 * Garments are sized by their shoulders, so every hanger is equally wide and lengths keep
 * their real proportions. Pieces hang side-on along a sagging rope; the focused one turns to
 * face the camera, and the spotlit one can be turned round by dragging. Moving the rail swings
 * every garment like a pendulum. Soft shadows fall on a transparent plane, so they land on the
 * page's own backdrop.
 *
 * Performance: one shared shadow-casting light, alpha-tested (not blended) cloth, shared
 * hanger geometry, off-screen pieces culled, the loop paused when off-screen or hidden, and
 * the pixel ratio lowered on slow devices.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type SceneItem = {
  id: string;
  /** Photo URL (same-origin, so its pixels can be read). */
  image?: string;
  /** Fallback artwork as standalone SVG markup. */
  svg?: string;
  /** Text on the price tag. */
  label: string;
  /** More photos of the same piece, same framing as the front: they shape and cover it in 3D. */
  views?: { back?: string; left?: string; right?: string };
};

/** Which side of a piece faces the camera. */
export type GarmentView = "front" | "back" | "left" | "right";

export type RailSceneOptions = {
  canvas: HTMLCanvasElement;
  reducedMotion: boolean;
  onHover: (index: number | null) => void;
  /** Pixels the rail travels per item: lets the page map a drag onto the rail. */
  onLayout: (stepPx: number) => void;
  onReady: () => void;
};

export type RailScene = {
  setItems: (items: SceneItem[]) => void;
  setSize: (width: number, height: number) => void;
  /** Rail position in items (fractional while dragging). */
  setTarget: (position: number, dragging: boolean) => void;
  /** Piece focused from outside the canvas (keyboard), or null. */
  setFocus: (index: number | null) => void;
  /** Hang a different photo of one piece (undefined puts its first photo back). */
  setImage: (index: number, image: string | undefined) => void;
  /** Bring one piece off the line into the spotlight (null puts it back). */
  setSelected: (index: number | null) => void;
  /** Turn the spotlit piece to show one side. */
  turnTo: (index: number, view: GarmentView) => void;
  /** Turn the spotlit piece by some radians (dragging it). */
  spin: (radians: number) => void;
  /** On-screen box of a piece, in client pixels. */
  screenRect: (index: number) => DOMRect | null;
  /** Height of a sheet covering the bottom of the window (phones), so the spotlit piece fits above it. */
  setSheet: (px: number) => void;
  enter: () => void;
  pick: (clientX: number, clientY: number) => number | null;
  setRunning: (running: boolean) => void;
  dispose: () => void;
};

/* ── Tunables (world units: a hanger is about 0.6 wide) ──────────── */

const STEP = 0.5; // spacing of side-on pieces
const SPREAD = 0.46; // neighbours step aside for a piece turned to face us
const FACE_SCALE = 1.16;
const FACE_FORWARD = 0.32;
const SIDE_YAW = 1.4; // radians a piece is turned away when not in focus
const GARMENT_TOP = -0.115; // below the rope, where the shoulders sit on the hanger
const FOV = 22;
const GRID_X = 51; // columns of the garment mesh
/** Every garment's shoulders are made this wide, so hangers match and lengths stay true. */
const SHOULDER_W = 0.6;
const MIN_LEN = 1.6; // garment length limits, so an odd photo can't hang tiny or huge
const MAX_LEN = 3.1;
const MAX_W = 1.9;
/** A lifestyle photo (no plain background) hangs as a printed panel this long. */
const PANEL_LEN = 2.3;
const PANEL_MAX_W = 1.15;
/** Without a side photo: half the depth of a cross-section, as a share of half its width.
 *  Clothes on a hanger hang flat: about a fifth as deep as they are wide. */
const DEPTH_RATIO = 0.2;
const MAX_HALF_DEPTH = 0.075;
const FOLD_DEPTH = 0.016;
const FOLDS_PER_UNIT = 4.2;
const SEAM_GAP = 0.0015; // keeps the front and back halves apart where they meet
const SEL_Z = 0.55; // how far the selected piece comes towards the camera
const MAX_TEX_H = 1600; // the spotlit piece fills most of the stage, so keep it sharp

const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Critically damped spring, integrated implicitly (stable at any frame time). */
function spring(s: { x: number; v: number }, target: number, omega: number, dt: number) {
  const f = 1 + 2 * dt * omega;
  const oo = omega * omega;
  const hoo = dt * oo;
  const hhoo = dt * hoo;
  const detInv = 1 / (f + hhoo);
  const x = (f * s.x + dt * s.v + hhoo * target) * detInv;
  const v = (s.v + hoo * (target - s.x)) * detInv;
  s.x = x;
  s.v = v;
}

/* ── Image preparation ───────────────────────────────────────────── */

type Prepared = {
  canvas: HTMLCanvasElement;
  /** Height when the width is 1. */
  aspect: number;
  /** Coarse inside/outside grid (row 0 at the top), used for the body's depth and for picking. */
  gx: number;
  gy: number;
  inside: Uint8Array;
  /** Outermost inside column of each grid row, or -1 for an empty row. */
  rowLo: Int16Array;
  rowHi: Int16Array;
  /** Width across the shoulders (just below the top), as a fraction of the garment's width. */
  shoulder: number;
  /** A lifestyle photo that could not be cut out: hangs as a thin printed panel. */
  panel: boolean;
};

/** Depth of a garment, row by row, read from a side photo's silhouette. */
type SideProfile = {
  /** Half the depth of each front-grid row, in garment widths. */
  half: Float32Array;
  /** Middle of each row in the side photo, as a fraction of its width. */
  center: Float32Array;
  /** The side photo's width, in garment widths. */
  width: number;
  /** How much each row's depth was squeezed from what the side photo shows (1 = not at all). */
  squash: Float32Array;
};

type Views = { back?: Prepared; left?: Prepared; right?: Prepared };

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`image failed: ${src}`));
    img.src = src;
  });
}

async function loadSvg(markup: string): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml" }));
  try {
    return await loadImage(url);
  } finally {
    // The decoded image keeps its pixels.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

/**
 * Flood-fills a plain studio background (whatever colour the corners are) to transparent.
 * Returns false, changing nothing, when the photo has no such background (a lifestyle shot):
 * cutting those up leaves ragged holes, so they hang as a printed panel instead.
 */
function keyBackground(px: Uint8ClampedArray, w: number, h: number): boolean {
  const corners = [0, w - 1, (h - 1) * w, h * w - 1];
  let r = 0,
    g = 0,
    b = 0;
  for (const c of corners) {
    r += px[c * 4];
    g += px[c * 4 + 1];
    b += px[c * 4 + 2];
  }
  r /= 4;
  g /= 4;
  b /= 4;
  const tol = 38 * 38;
  const matches = (i: number) => {
    const dr = px[i * 4] - r;
    const dg = px[i * 4 + 1] - g;
    const db = px[i * 4 + 2] - b;
    return dr * dr + dg * dg + db * db < tol;
  };

  // A studio backdrop: all four corners agree, and most of the border is backdrop.
  if (!corners.every(matches)) return false;
  let onBorder = 0;
  let borderTotal = 0;
  for (let x = 0; x < w; x += 2) {
    onBorder += +matches(x) + +matches((h - 1) * w + x);
    borderTotal += 2;
  }
  for (let y = 0; y < h; y += 2) {
    onBorder += +matches(y * w) + +matches(y * w + w - 1);
    borderTotal += 2;
  }
  if (onBorder / borderTotal < 0.7) return false;

  const removed = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let top = 0;
  const seed = (i: number) => {
    if (!removed[i] && matches(i)) {
      removed[i] = 1;
      stack[top++] = i;
    }
  };
  for (let x = 0; x < w; x++) {
    seed(x);
    seed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    seed(y * w);
    seed(y * w + w - 1);
  }
  let removedCount = top;
  while (top > 0) {
    const i = stack[--top];
    const x = i % w;
    const before = top;
    if (x > 0) seed(i - 1);
    if (x < w - 1) seed(i + 1);
    if (i >= w) seed(i - w);
    if (i < w * (h - 1)) seed(i + w);
    removedCount += top - before;
  }
  // Too little left, or too little removed: not a clean cut-out.
  const share = removedCount / (w * h);
  if (share < 0.12 || share > 0.92) return false;
  // A clean cut-out stands free: what is left must not run into the sides or the top (apart
  // from a hanger hook in the middle of the top). If it does, the "background" was a room
  // (furniture, a doorway, patches of sunlight) and cutting it would leave a torn shape.
  let stuck = 0;
  let edge = 0;
  for (let y = 0; y < h; y += 2) {
    stuck += +!removed[y * w] + +!removed[y * w + w - 1];
    edge += 2;
  }
  for (let x = 0; x < w; x += 2) {
    if (x > w * 0.3 && x < w * 0.7) continue;
    stuck += +!removed[x];
    edge += 1;
  }
  if (stuck / edge > 0.04) return false;

  for (let i = 0; i < w * h; i++) {
    if (removed[i]) {
      px[i * 4 + 3] = 0;
      continue;
    }
    // Soften the cut edge a little.
    const x = i % w;
    const edge =
      (x > 0 && removed[i - 1]) ||
      (x < w - 1 && removed[i + 1]) ||
      (i >= w && removed[i - w]) ||
      (i < w * (h - 1) && removed[i + w]);
    if (edge) px[i * 4 + 3] = Math.min(px[i * 4 + 3], 150);
  }
  return true;
}

function prepare(img: HTMLImageElement): Prepared {
  const nw = img.naturalWidth || 400;
  const nh = img.naturalHeight || 1060;
  const s = Math.min(1, MAX_TEX_H / nh, 1200 / nw);
  const w = Math.max(2, Math.round(nw * s));
  const h = Math.max(2, Math.round(nh * s));

  const src = document.createElement("canvas");
  src.width = w;
  src.height = h;
  const ctx = src.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;

  const cornerAlpha = Math.min(px[3], px[(w - 1) * 4 + 3], px[(h - 1) * w * 4 + 3], px[(h * w - 1) * 4 + 3]);
  // Already transparent (PNG cut-out), keyed here, or a lifestyle photo hung as a panel.
  const panel = cornerAlpha > 250 && !keyBackground(px, w, h);

  // Crop to what is left.
  const rowMin = new Int32Array(h).fill(w);
  const rowMax = new Int32Array(h).fill(-1);
  let x0 = w,
    y0 = h,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (px[(y * w + x) * 4 + 3] > 24) {
        if (x < rowMin[y]) rowMin[y] = x;
        rowMax[y] = x;
        if (y < y0) y0 = y;
        y1 = y;
      }
    }
  }
  if (y1 < y0) {
    x0 = 0;
    y0 = 0;
    x1 = w - 1;
    y1 = h - 1;
  } else {
    // A hanger hook photographed above the shoulders is a narrow strip at the top: drop it,
    // the rail has its own hanger.
    let widest = 0;
    for (let y = y0; y <= y1; y++) widest = Math.max(widest, rowMax[y] - rowMin[y] + 1);
    if (!panel) {
      const limit = y0 + Math.round((y1 - y0) * 0.18);
      let y = y0;
      while (y < limit && rowMax[y] - rowMin[y] + 1 < widest * 0.2) y++;
      if (y < limit) {
        for (let k = y0; k < y; k++) for (let x = 0; x < w; x++) px[(k * w + x) * 4 + 3] = 0;
        y0 = y;
      }
    }
    for (let y = y0; y <= y1; y++) {
      if (rowMax[y] < 0) continue;
      x0 = Math.min(x0, rowMin[y]);
      x1 = Math.max(x1, rowMax[y]);
    }
  }
  ctx.putImageData(data, 0, 0);
  const cw = x1 - x0 + 1;
  const ch = y1 - y0 + 1;
  const out = document.createElement("canvas");
  out.width = cw;
  out.height = ch;
  const octx = out.getContext("2d", { willReadFrequently: true })!; // read back for the texture
  if (panel) {
    octx.beginPath();
    octx.roundRect(0, 0, cw, ch, cw * 0.025);
    octx.clip();
  }
  octx.drawImage(src, x0, y0, cw, ch, 0, 0, cw, ch);

  // Coarse silhouette grid.
  const aspect = ch / cw;
  const gx = GRID_X;
  const gy = clamp(Math.round((gx - 1) * aspect) + 1, 2, 140);
  const inside = new Uint8Array(gx * gy);
  const rowLo = new Int16Array(gy).fill(-1);
  const rowHi = new Int16Array(gy).fill(-1);
  for (let r = 0; r < gy; r++) {
    for (let c = 0; c < gx; c++) {
      const sx = x0 + Math.round((c / (gx - 1)) * (cw - 1));
      const sy = y0 + Math.round((r / (gy - 1)) * (ch - 1));
      const on = px[(sy * w + sx) * 4 + 3] > 110 && c > 0 && c < gx - 1 && r < gy - 1;
      if (!on) continue;
      inside[r * gx + c] = 1;
      if (rowLo[r] < 0) rowLo[r] = c;
      rowHi[r] = c;
    }
  }

  // Shoulder width: measured in full-resolution rows a little below the top (the grid is too
  // coarse), widest of a few rows so a neckline doesn't count.
  let shoulder = 0.7;
  if (!panel) {
    let best = 0;
    for (let f = 0.03; f <= 0.061; f += 0.01) {
      const y = y0 + Math.round(ch * f);
      if (rowMax[y] >= 0) best = Math.max(best, (rowMax[y] - rowMin[y] + 1) / cw);
    }
    if (best > 0) shoulder = best;
  }

  return { canvas: out, aspect, gx, gy, inside, rowLo, rowHi, shoulder, panel };
}

/** Garment widths per world unit: shoulders hang SHOULDER_W wide, lengths kept within limits. */
function garmentScale(p: Prepared) {
  if (p.panel) return Math.min(PANEL_LEN / p.aspect, PANEL_MAX_W);
  let s = clamp(SHOULDER_W / Math.max(0.12, p.shoulder), 0.5, MAX_W);
  if (p.aspect * s > MAX_LEN) s = MAX_LEN / p.aspect;
  if (p.aspect * s < MIN_LEN) s = Math.min(MIN_LEN / p.aspect, MAX_W);
  return s;
}

/** Reads the depth of every row of `front` from the silhouette of a side photo. */
function sideProfile(front: Prepared, side?: Prepared): SideProfile | null {
  if (!side || side.panel || front.panel) return null;
  const { gy } = front;
  const width = front.aspect / side.aspect; // both photos span the garment's full length
  const half = new Float32Array(gy);
  const center = new Float32Array(gy).fill(0.5);
  for (let r = 0; r < gy; r++) {
    const rs = Math.round((r / Math.max(1, gy - 1)) * (side.gy - 1));
    const lo = side.rowLo[rs];
    const hi = side.rowHi[rs];
    if (lo < 0) continue;
    half[r] = clamp((((hi - lo) / (side.gx - 1)) * width) / 2, 0, 0.3);
    center[r] = (lo + hi) / 2 / (side.gx - 1);
  }
  // Smooth row to row: a side photo's edge is noisy at this resolution.
  for (let pass = 0; pass < 2; pass++) {
    const copy = half.slice();
    for (let r = 1; r < gy - 1; r++) if (copy[r]) half[r] = (copy[r - 1] + 2 * copy[r] + copy[r + 1]) / 4 || copy[r];
  }
  return { half, center, width, squash: new Float32Array(gy).fill(1) };
}

/** Median of a few values (sorts in place). */
function median(values: number[]) {
  values.sort((a, b) => a - b);
  return values[values.length >> 1] ?? 0;
}

/**
 * Depth of the front surface at every grid point (the back is its mirror).
 *
 * Clothes on a hanger hang flat, with soft rounded edges. So the depth comes from the distance
 * to the outline: it rises quickly near the edge (the rounded fold of the cloth) and then
 * stays level (the flat front). Sleeves come out as slim tubes, because they are narrow, and
 * nothing jumps from one row to the next (where a cuff ends, say).
 *
 * How deep the level part is: from the side photo, if there is one (smoothed hard, so a
 * sleeve sticking out of it doesn't become a bump), else a fixed share of the shoulders.
 * Soft folds fall towards the hem.
 */
function volumeDepth(p: Prepared, profile: SideProfile | null, foldSeed: number) {
  const { gx, gy, inside, panel } = p;
  const cell = 1 / (gx - 1);
  const n = gx * gy;

  // Distance to the outline, in grid cells (chamfer, two passes). The top counts as outline.
  const dist = new Float32Array(n);
  for (let i = 0; i < n; i++) dist[i] = inside[i] ? 1e6 : 0;
  const D2 = Math.SQRT2;
  const relax = (i: number, j: number, cost: number) => {
    if (dist[j] + cost < dist[i]) dist[i] = dist[j] + cost;
  };
  for (let r = 0; r < gy; r++) {
    for (let c = 0; c < gx; c++) {
      const i = r * gx + c;
      if (!dist[i]) continue;
      if (r === 0) dist[i] = 1;
      if (c > 0) relax(i, i - 1, 1);
      if (r > 0) {
        relax(i, i - gx, 1);
        if (c > 0) relax(i, i - gx - 1, D2);
        if (c < gx - 1) relax(i, i - gx + 1, D2);
      }
    }
  }
  for (let r = gy - 1; r >= 0; r--) {
    for (let c = gx - 1; c >= 0; c--) {
      const i = r * gx + c;
      if (!dist[i]) continue;
      if (c < gx - 1) relax(i, i + 1, 1);
      if (r < gy - 1) {
        relax(i, i + gx, 1);
        if (c < gx - 1) relax(i, i + gx + 1, D2);
        if (c > 0) relax(i, i + gx - 1, D2);
      }
    }
  }

  // Depth of the level part, row by row.
  const base = panel ? 0.018 : clamp(p.shoulder * 0.5 * DEPTH_RATIO, 0.03, MAX_HALF_DEPTH);
  const level = new Float32Array(gy).fill(base);
  if (profile && !panel) {
    const raw = profile.half;
    const k = Math.max(2, Math.round(gy * 0.08));
    const med = new Float32Array(gy);
    for (let r = 0; r < gy; r++) {
      const win: number[] = [];
      for (let q = Math.max(0, r - k); q <= Math.min(gy - 1, r + k); q++) if (raw[q] > 0) win.push(raw[q]);
      med[r] = win.length ? median(win) : base;
    }
    for (let r = 0; r < gy; r++) {
      let sum = 0;
      let cnt = 0;
      for (let q = Math.max(0, r - k); q <= Math.min(gy - 1, r + k); q++) {
        sum += med[q];
        cnt++;
      }
      // A flared hem may hang a little deeper than the body, but cloth on a hanger stays flat.
      level[r] = clamp(sum / cnt, base * 0.6, base * 1.8);
    }
  }

  // Rounded edge: a quarter circle over `ramp`, then level.
  const ramp = panel ? 0.04 : 0.1;
  const depth = new Float32Array(n);
  for (let r = 0; r < gy; r++) {
    for (let c = 0; c < gx; c++) {
      const i = r * gx + c;
      if (!inside[i]) continue;
      // The outermost cloth points sit at depth 0, so the front and back meet exactly there.
      const t = Math.min(1, ((dist[i] - 1) * cell) / ramp);
      depth[i] = level[r] * Math.sqrt(Math.max(0, 1 - (1 - Math.max(0, t)) ** 2));
    }
  }

  if (!panel) {
    // Folds: soft vertical waves, growing towards the hem, faded out near the edges.
    for (let r = 0; r < gy; r++) {
      const t = r / Math.max(1, gy - 1);
      const fold = FOLD_DEPTH * Math.pow(clamp((t - 0.35) / 0.65, 0, 1), 1.4);
      if (!fold) continue;
      for (let c = 0; c < gx; c++) {
        const i = r * gx + c;
        if (!inside[i]) continue;
        const wave = Math.sin(c * cell * Math.PI * 2 * FOLDS_PER_UNIT + foldSeed + t * 1.7);
        depth[i] += fold * wave * clamp(((dist[i] - 1) * cell) / ramp, 0, 1);
      }
    }
  }
  return { depth, level };
}

/** The side photo is squeezed onto the depth the piece really has, rather than cropped. */
function fitSide(profile: SideProfile | null, level: Float32Array) {
  if (!profile) return;
  for (let r = 0; r < level.length; r++) {
    const raw = profile.half[r];
    profile.squash[r] = raw > 0 ? Math.min(1, level[r] / raw) : 1;
  }
}

/**
 * Wooden hanger bar following the piece's own shoulder line, a little below it, so it sits
 * inside the garment (only the hook shows at the neck, as on a real rail). `scale` is the
 * garment's size on the rail.
 */
function shoulderBar(p: Prepared, scale: number) {
  const { gx, gy, inside, aspect } = p;
  const topRow = (c: number) => {
    let best = -1;
    for (let k = Math.max(0, c - 1); k <= Math.min(gx - 1, c + 1); k++) {
      for (let r = 0; r < gy; r++) {
        if (inside[r * gx + k]) {
          if (best < 0 || r < best) best = r;
          break;
        }
      }
    }
    return best;
  };
  const half = Math.min(0.46, p.shoulder * scale * 0.5 * 0.86);
  const pts: THREE.Vector3[] = [];
  for (const f of [-1, -0.6, -0.25, 0, 0.25, 0.6, 1]) {
    const x = f * half;
    let y = -0.14; // where the hook ends
    if (f !== 0) {
      const c = Math.round((x / scale + 0.5) * (gx - 1));
      const r = topRow(clamp(c, 0, gx - 1));
      if (r < 0) return null;
      const edge = GARMENT_TOP - (r / Math.max(1, gy - 1)) * aspect * scale;
      y = Math.min(-0.14, edge - 0.06);
    }
    pts.push(new THREE.Vector3(x, y, 0));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.016, 8, false);
}

/**
 * The back's picture, in the front's coordinates: the back photo seen from behind (so
 * mirrored), cut to the front's silhouette so both halves meet. Where the back photo has
 * a gap, the front shows through, rather than a hole.
 */
function backCanvas(front: Prepared, back: Prepared) {
  const { width: w, height: h } = front.canvas;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(front.canvas, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.save();
  g.translate(w, 0);
  g.scale(-1, 1);
  g.drawImage(back.canvas, 0, 0, w, h);
  g.restore();
  return c;
}

/* ── Procedural textures ─────────────────────────────────────────── */

function ropeTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 32;
  const g = c.getContext("2d")!;
  g.fillStyle = "#8C6B47";
  g.fillRect(0, 0, 64, 32);
  // Twisted strands: diagonal bands with a light crest and dark groove.
  for (let k = -2; k < 4; k++) {
    const x = k * 22;
    const grad = g.createLinearGradient(x, 0, x + 22, 0);
    grad.addColorStop(0, "rgba(60,40,22,0.9)");
    grad.addColorStop(0.45, "rgba(214,182,136,0.85)");
    grad.addColorStop(1, "rgba(60,40,22,0.9)");
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x, 32);
    g.lineTo(x + 22, 32);
    g.lineTo(x + 44, 0);
    g.lineTo(x + 22, 0);
    g.closePath();
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function tagTexture(label: string, dark: boolean) {
  const c = document.createElement("canvas");
  c.width = 192;
  c.height = 84;
  const g = c.getContext("2d")!;
  g.fillStyle = dark ? "#151515" : "#FFFFFF";
  g.beginPath();
  g.roundRect(4, 4, 184, 76, 10);
  g.fill();
  g.fillStyle = dark ? "#FFFFFF" : "#151515";
  g.font = "600 34px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, 96, 45, 170);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* ── Scene ───────────────────────────────────────────────────────── */

type ClothUniforms = {
  uLen: { value: number };
  uPhase: { value: number };
  uFlip: { value: number };
  uAmp: { value: number };
  uSideOn: { value: number };
  uSideL: { value: THREE.Texture };
  uSideR: { value: THREE.Texture };
  uInside: { value: number };
};

type Garment = {
  index: number;
  root: THREE.Group;
  pivot: THREE.Group;
  yaw: THREE.Group;
  front: THREE.Mesh;
  back: THREE.Mesh;
  bar: THREE.Mesh;
  frontU: ClothUniforms;
  backU: ClothUniforms;
  tag: THREE.Mesh;
  tagLight: THREE.Texture;
  tagDark: THREE.Texture;
  tagIsDark: boolean;
  /** Length on the rail, in world units. */
  height: number;
  /** What hangs now: the main photo, or another one picked in the panel. */
  prep: Prepared;
  main: Prepared;
  views: Views;
  /** Geometry and textures of what hangs now (replaced when it changes). */
  cloth: { dispose: () => void }[];
  disposables: { dispose: () => void }[];
  /** Turned by the visitor while in the spotlight (radians). */
  turn: { x: number; v: number };
  turnTarget: number;
  face: { x: number; v: number };
  swing: { x: number; v: number };
  drop: { x: number; v: number };
  phase: number;
  jitter: number;
  x: number;
  sel: { x: number; v: number };
  away: { x: number; v: number };
};

export function createRailScene(opts: RailSceneOptions): RailScene {
  const { canvas, reducedMotion } = opts;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const maxDpr = 2; // sharp photos on phones too; lowered automatically if frames drop
  let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

  const key = new THREE.DirectionalLight(0xfff4e6, 2.1);
  key.position.set(-3.2, 5.5, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 512 : 1024);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0xf4f1ea, 0x6d6459, 0.75));
  const rim = new THREE.DirectionalLight(0xdfe8ff, 0.6);
  rim.position.set(4, 2, -3);
  scene.add(rim);

  // Catches the shadows and nothing else, so they fall on the page behind.
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 30),
    new THREE.ShadowMaterial({ color: 0x2a1c10, opacity: 0.2 })
  );
  shadowPlane.position.set(0, -6, -0.9);
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  /* Rope */
  const ropeTex = ropeTexture();
  const ropeMat = new THREE.MeshStandardMaterial({
    map: ropeTex,
    bumpMap: ropeTex,
    bumpScale: 1.4,
    roughness: 0.92,
  });
  let rope: THREE.Mesh | null = null;
  let ropeHalf = 6;
  let sag = 0.3;
  const ropeY = (x: number) => -sag * (1 - (x / ropeHalf) ** 2);

  function rebuildRope() {
    if (rope) {
      rope.geometry.dispose();
      scene.remove(rope);
    }
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 40; k++) {
      const x = -ropeHalf + (2 * ropeHalf * k) / 40;
      pts.push(new THREE.Vector3(x, ropeY(x), 0));
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.022, 10, false);
    ropeTex.repeat.set((ropeHalf * 2) / 0.06, 1);
    rope = new THREE.Mesh(geo, ropeMat);
    rope.castShadow = true;
    scene.add(rope);
  }

  /* Shared hanger parts */
  const metal = new THREE.MeshStandardMaterial({ color: 0xc7a66b, metalness: 1, roughness: 0.32 });
  const wood = new THREE.MeshStandardMaterial({ color: 0xa8743f, roughness: 0.5, metalness: 0 });
  const hookGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      [
        [-0.034, -0.14],
        [-0.034, -0.06],
        [-0.034, 0.0],
        [-0.024, 0.026],
        [0, 0.037],
        [0.024, 0.026],
        [0.034, 0.002],
        [0.027, -0.02],
      ].map(([x, y]) => new THREE.Vector3(x, y, 0))
    ),
    40,
    0.0065,
    6,
    false
  );
  const barGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      [
        [-0.46, -0.235],
        [-0.25, -0.168],
        [-0.034, -0.14],
        [0.18, -0.16],
        [0.46, -0.235],
      ].map(([x, y]) => new THREE.Vector3(x, y, 0))
    ),
    32,
    0.02,
    8,
    false
  );
  const tagGeo = new THREE.PlaneGeometry(0.19, 0.083);
  const stringGeo = new THREE.CylinderGeometry(0.0025, 0.0025, 0.07, 4);
  const stringMat = new THREE.MeshBasicMaterial({ color: 0x8a7a66 });

  const time = { value: 0 };

  // Stands in for a side photo a piece doesn't have.
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  blank.needsUpdate = true;

  /**
   * Cloth: the photo on a rounded body. Where the surface turns sideways, the side photo
   * (if any) takes over from the front one; the inside, seen through the hem, is dark.
   * The hem sways and ripples a little.
   */
  function clothMaterial(flip: number, phase: number, tint: number) {
    const u: ClothUniforms = {
      uLen: { value: 2 },
      uPhase: { value: phase },
      uFlip: { value: flip },
      uAmp: { value: reducedMotion ? 0 : 1 },
      uSideOn: { value: 0 },
      uSideL: { value: blank },
      uSideR: { value: blank },
      // Inside of the cloth (seen through the hem, or a hairline at the outline): the same
      // fabric in shade, not black.
      uInside: { value: 0.72 },
    };
    const mat = new THREE.MeshStandardMaterial({
      color: tint,
      alphaTest: 0.5,
      roughness: 0.86,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u, { uTime: time });
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform float uTime, uLen, uPhase, uFlip, uAmp;
          attribute vec4 aSide;
          varying vec2 vSideUv;
          varying float vSideW, vSideR;`
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float hang = clamp(-position.y / uLen, 0.0, 1.0);
          float w = hang * hang * uAmp;
          transformed.z += uFlip * w * (
            sin(uTime * 1.5 + position.y * 2.4 + uPhase) * 0.02 +
            sin(uTime * 2.3 + position.x * 6.0 + position.y * 3.0 + uPhase * 1.3) * 0.006);
          transformed.x += sin(uTime * 1.05 + position.y * 1.6 + uPhase * 1.7) * 0.01 * w;
          vSideR = step(0.0, objectNormal.x);
          vSideW = smoothstep(0.42, 0.86, abs(objectNormal.x));
          vec2 sideU = uFlip > 0.0 ? aSide.xz : aSide.yw;
          vSideUv = vec2(mix(sideU.x, sideU.y, vSideR), uv.y);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform sampler2D uSideL, uSideR;
          uniform float uSideOn, uInside;
          varying vec2 vSideUv;
          varying float vSideW, vSideR;`
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          if (uSideOn > 0.5) {
            vec4 side = mix(texture2D(uSideL, vSideUv), texture2D(uSideR, vSideUv), vSideR);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * side.rgb, vSideW * smoothstep(0.35, 0.75, side.a));
          }
          if (!gl_FrontFacing) diffuseColor.rgb *= uInside;`
        );
    };
    mat.customProgramCacheKey = () => "rail-cloth-3d";
    return { mat, u };
  }

  /**
   * The garment's front surface (the back is the same mesh mirrored in depth). `aSide` holds,
   * for every point, where it falls in the side photos: (left photo, front side), (left,
   * back side), (right, front), (right, back). A missing side borrows the other one.
   */
  function bodyGeometry(p: Prepared, depth: Float32Array, left: SideProfile | null, right: SideProfile | null) {
    const h = p.aspect;
    const geo = new THREE.PlaneGeometry(1, h, p.gx - 1, p.gy - 1);
    geo.translate(0, -h / 2, 0);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const side = new Float32Array(pos.count * 4).fill(0.5);
    // A side photo's right edge is the front (left photo) or the back (right photo).
    const at = (prof: SideProfile, dir: number, r: number, z: number) =>
      prof.center[r] + (dir * z) / (prof.width * prof.squash[r]);
    const onLeft = left ? { prof: left, dir: 1 } : right ? { prof: right, dir: -1 } : null;
    const onRight = right ? { prof: right, dir: -1 } : left ? { prof: left, dir: 1 } : null;
    for (let i = 0; i < pos.count; i++) {
      const z = depth[i];
      // A hair in front of 0, so where the front and back meet at the outline, each is
      // clearly on its own side: exactly level, the two would flicker (the dark inside of the
      // other half showing through as a black line).
      pos.setZ(i, z + SEAM_GAP);
      const r = Math.floor(i / p.gx);
      if (onLeft) {
        side[i * 4] = at(onLeft.prof, onLeft.dir, r, z);
        side[i * 4 + 1] = at(onLeft.prof, onLeft.dir, r, -z);
      }
      if (onRight) {
        side[i * 4 + 2] = at(onRight.prof, onRight.dir, r, z);
        side[i * 4 + 3] = at(onRight.prof, onRight.dir, r, -z);
      }
    }
    geo.setAttribute("aSide", new THREE.BufferAttribute(side, 4));
    geo.computeVertexNormals();
    return geo;
  }

  /* State */
  let garments: Garment[] = [];
  let buildToken = 0;
  let contentH = 3;
  let visHalfW = 4;
  let ppu = 100;
  let width = 1;
  let height = 1;
  let rail = { x: 0, v: 0 };
  let railTarget = 0;
  let railInit = false;
  let dragging = false;
  let prevRailV = 0;
  let entered = false;
  let enteredAt = 0;
  let ready = false;
  let externalFocus: number | null = null;
  let selected: number | null = null;
  let lastSelected = 0;
  let narrow = false;
  let sheetPx = 0;
  const tmpV = new THREE.Vector3();

  /** World height, on the spotlight plane, of the lowest canvas row the visitor can see. */
  function visibleBottomY() {
    const rect = canvas.getBoundingClientRect();
    const limit = innerHeight - (narrow ? sheetPx : 0) - 14;
    const row = clamp(limit - rect.top, 60, rect.height - 10);
    tmpV.set(0, 1 - (2 * row) / rect.height, 0.5).unproject(camera).sub(camera.position).normalize();
    const t = (SEL_Z - camera.position.z) / tmpV.z;
    return camera.position.y + tmpV.y * t;
  }
  let hovered: number | null = null;
  let pointerNdc: { x: number; y: number } | null = null;
  let pointerDirty = false;
  const parallax = { x: 0, y: 0 };
  const camBase = new THREE.Vector3();
  const lookAt = new THREE.Vector3();

  function layout() {
    const maxH = garments.length ? Math.max(...garments.map((g) => g.height)) : 2.6;
    const top = 0.16;
    const bottom = -(-GARMENT_TOP + maxH * FACE_SCALE) - 0.12 - 0.3; // sag allowance
    contentH = top - bottom;
    const aspect = width / height;
    const half = THREE.MathUtils.degToRad(FOV / 2);
    const dist = (contentH / 2) / Math.tan(half) * 1.02 + FACE_FORWARD;
    const cy = (top + bottom) / 2;
    visHalfW = (contentH / 2) * aspect * 1.02;
    sag = Math.min(0.06 * visHalfW * 2, 0.34);
    ropeHalf = visHalfW + 1.4;
    narrow = width < 768;
    camBase.set(0, cy + 0.32, dist);
    lookAt.set(0, cy, 0);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    ppu = height / (2 * Math.tan(half) * dist);
    rebuildRope();

    const sc = key.shadow.camera;
    sc.left = -visHalfW - 1.5;
    sc.right = visHalfW + 1.5;
    sc.top = 2.5;
    sc.bottom = -contentH - 2;
    sc.near = 1;
    sc.far = 20;
    key.target.position.set(0, cy, 0);
    key.position.set(-3.2, cy + 5.5, 7);
    sc.updateProjectionMatrix();

    opts.onLayout(STEP * ppu);
  }

  function setSize(w: number, h: number) {
    width = Math.max(1, Math.round(w));
    height = Math.max(1, Math.round(h));
    renderer.setSize(width, height, false);
    layout();
  }

  function disposeGarment(g: Garment) {
    scene.remove(g.root);
    for (const d of g.cloth) d.dispose();
    for (const d of g.disposables) d.dispose();
  }

  /**
   * The photo as a texture, with its edge colours spread out under the transparent
   * background. A transparent pixel is stored as black; smoothing (and the smaller copies
   * used at a distance) would mix that black into the dress's edge, drawing a dark outline.
   * Uploaded as raw pixels: a canvas would turn hidden colours back to black.
   */
  function photoTexture(canvas: HTMLCanvasElement) {
    const w = canvas.width;
    const h = canvas.height;
    const orig = canvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h).data;

    // Fill: average colour first, then ever finer blurred copies, then the photo on top.
    // Shrinking on a canvas averages by coverage, so each copy carries the nearby cloth colour
    // into the empty pixels around it.
    const fill = document.createElement("canvas");
    fill.width = w;
    fill.height = h;
    const f = fill.getContext("2d", { willReadFrequently: true })!;
    f.imageSmoothingEnabled = true;
    f.imageSmoothingQuality = "high";
    const tiny = document.createElement("canvas");
    for (let size = 1; size <= 512 && size < Math.max(w, h); size *= 2) {
      const sw = Math.max(1, Math.round((w / Math.max(w, h)) * size));
      const sh = Math.max(1, Math.round((h / Math.max(w, h)) * size));
      tiny.width = sw;
      tiny.height = sh;
      const t = tiny.getContext("2d", { willReadFrequently: true })!;
      t.imageSmoothingEnabled = true;
      t.imageSmoothingQuality = "high";
      t.drawImage(canvas, 0, 0, sw, sh);
      if (size === 1) {
        // Only the colour of the coarsest copy: it must cover everything.
        const px = t.getImageData(0, 0, 1, 1).data;
        f.fillStyle = `rgb(${px[0]},${px[1]},${px[2]})`;
        f.fillRect(0, 0, w, h);
      } else f.drawImage(tiny, 0, 0, w, h);
    }
    const filled = f.getImageData(0, 0, w, h).data;

    // Hidden colours from the fill, everything visible from the photo; rows flipped for WebGL.
    const data = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const src = y * w * 4;
      const dst = (h - 1 - y) * w * 4;
      for (let x = 0; x < w * 4; x += 4) {
        const a = orig[src + x + 3];
        const from = a > 8 ? orig : filled;
        data[dst + x] = from[src + x];
        data[dst + x + 1] = from[src + x + 1];
        data[dst + x + 2] = from[src + x + 2];
        data[dst + x + 3] = a;
      }
    }
    const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * Builds the body for `prep` (and its extra views) and hangs it on garment `g` in place:
   * it keeps its spot, swing and spotlight.
   */
  function dress(g: Garment, prep: Prepared, views: Views) {
    const left = sideProfile(prep, views.left);
    const right = sideProfile(prep, views.right);
    const { depth, level } = volumeDepth(prep, left ?? right, g.phase * 3.1);
    fitSide(left, level);
    fitSide(right, level);
    const geo = bodyGeometry(prep, depth, left, right);
    const tex = photoTexture(prep.canvas);
    const back = views.back && !prep.panel && !views.back.panel ? photoTexture(backCanvas(prep, views.back)) : null;
    const sideL = left && views.left ? photoTexture(views.left.canvas) : null;
    const sideR = right && views.right ? photoTexture(views.right.canvas) : null;

    for (const d of g.cloth) d.dispose();
    g.cloth = [geo, tex, back, sideL, sideR].filter((d): d is NonNullable<typeof d> => !!d);

    const frontMat = g.front.material as THREE.MeshStandardMaterial;
    const backMat = g.back.material as THREE.MeshStandardMaterial;
    g.front.geometry = geo;
    g.back.geometry = geo;
    frontMat.map = tex;
    backMat.map = back ?? tex;
    // No back photo: the front shows through, a little darker, so the back reads as the back.
    backMat.color.setHex(back ? 0xf4f1ec : 0xd2cec8);
    for (const u of [g.frontU, g.backU]) {
      u.uLen.value = prep.aspect;
      u.uSideOn.value = sideL || sideR ? 1 : 0;
      u.uSideL.value = sideL ?? sideR ?? blank;
      u.uSideR.value = sideR ?? sideL ?? blank;
    }
    frontMat.needsUpdate = backMat.needsUpdate = true;

    const s = garmentScale(prep);
    g.front.scale.set(s, s, s);
    g.back.scale.set(s, s, -s);
    g.height = prep.aspect * s;
    // The hanger follows the shoulders, hidden inside the garment; a printed panel (or an
    // odd shape) gets the standard one.
    const bar = prep.panel ? null : shoulderBar(prep, s);
    g.bar.geometry = bar ?? barGeo;
    g.bar.scale.x = bar ? 1 : 0.72;
    if (bar) g.cloth.push(bar);
    g.prep = prep;
    for (const t of [tex, back, sideL, sideR]) if (t) renderer.initTexture(t);
  }

  let sceneItems: SceneItem[] = [];
  const imageTokens = new Map<number, number>();

  /** Hang another photo of one piece (undefined puts its main photo, and its views, back). */
  async function setImage(index: number, image: string | undefined) {
    const token = (imageTokens.get(index) ?? 0) + 1;
    imageTokens.set(index, token);
    const find = () => garments.find((q) => q.index === index);
    if (!image) {
      const g = find();
      if (g && g.prep !== g.main) dress(g, g.main, g.views);
      return;
    }
    const build = buildToken;
    const img = await loadImage(image).catch(() => null);
    if (!img || imageTokens.get(index) !== token || build !== buildToken) return;
    let prep: Prepared;
    try {
      prep = prepare(img);
    } catch {
      return;
    }
    const g = find();
    if (g) dress(g, prep, {});
  }

  async function loadPrepared(src?: string) {
    if (!src) return undefined;
    const img = await loadImage(src).catch(() => null);
    if (!img) return undefined;
    try {
      return prepare(img);
    } catch {
      return undefined;
    }
  }

  /**
   * Back and side photos, fetched once the rail is up (one piece at a time, so the first
   * view isn't held up), then built into each piece.
   */
  async function loadViews(token: number) {
    for (const g of garments) {
      const v = sceneItems[g.index]?.views;
      if (!v || !(v.back || v.left || v.right)) continue;
      const [back, left, right] = await Promise.all([loadPrepared(v.back), loadPrepared(v.left), loadPrepared(v.right)]);
      if (token !== buildToken) return;
      g.views = { back, left, right };
      if (g.prep === g.main) dress(g, g.main, g.views);
    }
  }

  async function buildGarment(item: SceneItem, index: number): Promise<Garment | null> {
    let img: HTMLImageElement | null = null;
    if (item.image) img = await loadImage(item.image).catch(() => null);
    if (!img && item.svg) img = await loadSvg(item.svg).catch(() => null);
    if (!img) return null;

    let prep: Prepared;
    try {
      prep = prepare(img);
    } catch {
      // Unreadable pixels (cross-origin): try the artwork instead.
      if (!item.svg || !item.image) return null;
      const art = await loadSvg(item.svg).catch(() => null);
      if (!art) return null;
      prep = prepare(art);
    }

    const phase = (index * 1.618) % (Math.PI * 2);
    const { mat: frontMat, u: frontU } = clothMaterial(1, phase, 0xffffff);
    const { mat: backMat, u: backU } = clothMaterial(-1, phase, 0xd2cec8);

    const front = new THREE.Mesh(undefined, frontMat);
    front.castShadow = true;
    const back = new THREE.Mesh(undefined, backMat);
    for (const m of [front, back]) {
      m.position.y = GARMENT_TOP;
      m.userData.index = index;
    }

    const hook = new THREE.Mesh(hookGeo, metal);
    const bar = new THREE.Mesh(barGeo, wood);
    hook.castShadow = bar.castShadow = true;

    const yaw = new THREE.Group();
    yaw.add(front, back, hook, bar);

    const tagLight = tagTexture(item.label, false);
    const tagDark = tagTexture(item.label, true);
    const tagMat = new THREE.MeshBasicMaterial({ map: tagLight, transparent: true, toneMapped: false });
    const tag = new THREE.Mesh(tagGeo, tagMat);
    tag.position.set(0.07, 0.13, 0.01);
    const string = new THREE.Mesh(stringGeo, stringMat);
    string.position.set(0.05, 0.065, 0.005);
    string.rotation.z = 0.3;

    const pivot = new THREE.Group();
    pivot.add(yaw, tag, string);
    const root = new THREE.Group();
    root.add(pivot);
    root.visible = false;

    const g: Garment = {
      index,
      root,
      pivot,
      yaw,
      front,
      back,
      bar,
      frontU,
      backU,
      tag,
      tagLight,
      tagDark,
      tagIsDark: false,
      height: 2,
      prep,
      main: prep,
      views: {},
      cloth: [],
      disposables: [frontMat, backMat, tagMat, tagLight, tagDark],
      turn: { x: 0, v: 0 },
      turnTarget: 0,
      face: { x: 0, v: 0 },
      swing: { x: 0, v: 0 },
      drop: { x: 2.2, v: 0 },
      phase,
      jitter: Math.sin(index * 12.9898) * 0.5,
      x: 0,
      sel: { x: 0, v: 0 },
      away: { x: 0, v: 0 },
    };
    dress(g, prep, {});
    return g;
  }

  async function setItems(items: SceneItem[]) {
    const token = ++buildToken;
    sceneItems = items;
    imageTokens.clear();
    const built = await Promise.all(items.map((it, i) => buildGarment(it, i).catch(() => null)));
    if (token !== buildToken) {
      built.forEach((g) => g && disposeGarment(g));
      return;
    }
    garments.forEach(disposeGarment);
    // Keep positions stable even if a piece failed to load.
    garments = built.filter((g): g is Garment => !!g);
    for (const g of garments) scene.add(g.root);
    if (items.length && !garments.length) return; // nothing usable: page keeps its fallback
    layout();
    // Upload textures and compile shaders before the first visible frame.
    renderer.compile(scene, camera);
    if (!ready) {
      ready = true;
      opts.onReady();
    }
    if (entered) enteredAt = performance.now() / 1000;
    void loadViews(token);
  }

  /* Picking and hover */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function hitTest(x: number, y: number): number | null {
    ndc.set(x, y);
    raycaster.setFromCamera(ndc, camera);
    const meshes: THREE.Object3D[] = [];
    for (const g of garments) if (g.root.visible) meshes.push(g.front, g.back);
    const hits = raycaster.intersectObjects(meshes, false);
    for (const hit of hits) {
      const g = garments.find((q) => q.index === hit.object.userData.index);
      if (!g || !hit.uv) continue;
      const c = Math.round(hit.uv.x * (g.prep.gx - 1));
      const r = Math.round((1 - hit.uv.y) * (g.prep.gy - 1));
      if (g.prep.inside[r * g.prep.gx + c]) return g.index;
    }
    return null;
  }

  function toNdc(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 2 - 1,
      y: -((clientY - rect.top) / rect.height) * 2 + 1,
    };
  }

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    pointerNdc = toNdc(e.clientX, e.clientY);
    pointerDirty = true;
  };
  const onLeave = () => {
    pointerNdc = null;
    pointerDirty = true;
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);

  function setHovered(next: number | null) {
    if (next === hovered) return;
    hovered = next;
    canvas.style.cursor = next === null ? "" : "pointer";
    opts.onHover(next);
  }

  /* Loop */
  let running = false;
  let raf = 0;
  let last = 0;
  let slowFrames = 0;
  let frameCount = 0;

  function frame(nowMs: number) {
    raf = requestAnimationFrame(frame);
    const now = nowMs / 1000;
    const dt = Math.min(1 / 30, last ? now - last : 1 / 60);
    last = now;
    time.value = now;

    // Lower the resolution if the device can't keep up.
    frameCount++;
    if (frameCount > 30 && dt > 1 / 40) slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames > 45 && dpr > 1) {
      dpr = Math.max(1, dpr - 0.25);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      slowFrames = 0;
    }

    if (!railInit) {
      rail.x = railTarget;
      railInit = true;
    }
    spring(rail, railTarget, dragging ? 38 : reducedMotion ? 11 : 8.5, dt);
    const railAcc = (rail.v - prevRailV) / Math.max(dt, 1e-4);
    prevRailV = rail.v;

    if (selected !== null) {
      if (hovered !== null) setHovered(null);
      pointerDirty = false;
    } else if (pointerDirty && !dragging) {
      pointerDirty = false;
      setHovered(pointerNdc ? hitTest(pointerNdc.x, pointerNdc.y) : null);
    } else if (dragging && hovered !== null) setHovered(null);

    const focus = selected ?? hovered ?? externalFocus;
    const anySel = garments.some((g) => g.sel.x > 0.001);
    const selBottom = anySel ? visibleBottomY() : 0;
    const sinceEnter = now - enteredAt;

    for (const g of garments) {
      const d = g.index - rail.x;
      const near = Math.max(0, 1 - Math.abs(d) * 1.15);
      const faceTarget =
        selected !== null
          ? selected === g.index ? 1 : 0
          : Math.max(dragging ? near : near * near, focus === g.index ? 1 : 0);
      spring(g.face, faceTarget, reducedMotion ? 11 : 9, dt);
    }

    for (const g of garments) {
      const d = g.index - rail.x;
      let x = d * STEP;
      for (const o of garments) {
        if (o === g || o.face.x < 0.01) continue;
        x += o.face.x * SPREAD * clamp(g.index - o.index, -1, 1);
      }
      // Selection: the others slide off along the rope, the chosen one takes the spotlight.
      const ref = selected ?? lastSelected;
      const gap = Math.abs(g.index - ref);
      spring(g.away, selected !== null && g.index !== selected ? 1 : 0, reducedMotion ? 9 : 7.5 - Math.min(3, gap * 0.6), dt);
      spring(g.sel, selected === g.index ? 1 : 0, reducedMotion ? 8 : 6.5, dt);
      x += Math.sign(g.index - ref || 1) * g.away.x * (visHalfW * 1.6 + gap * STEP);
      const selX = narrow ? 0 : -visHalfW * 0.36;
      const sel = clamp(g.sel.x, 0, 1.05);
      x = lerp(x, selX, sel);
      g.x = x;
      const visible = entered && Math.abs(x) < visHalfW + 1.1;
      g.root.visible = visible;
      if (!visible) continue;

      const f = clamp(g.face.x, 0, 1.2);
      const side = -clamp(d * 2.5, -1, 1) * (SIDE_YAW + g.jitter * 0.18);
      // Turned round by the visitor in the spotlight; put back the shortest way round.
      if (selected !== g.index) g.turnTarget = Math.round(g.turnTarget / TAU) * TAU;
      spring(g.turn, g.turnTarget, reducedMotion ? 14 : 9, dt);
      if (selected !== g.index && Math.abs(g.turn.x - g.turnTarget) < 1e-3 && g.turnTarget) {
        g.turn.x -= g.turnTarget;
        g.turnTarget = 0;
      }
      const turned = Math.atan2(Math.sin(g.turn.x), Math.cos(g.turn.x));
      // Less idle sway once turned, so a side or the back holds still to be looked at.
      const sway = reducedMotion ? 0 : Math.sin(now * 0.55 + g.phase) * 0.2 * (1 - Math.min(1, Math.abs(turned) * 2));
      g.yaw.rotation.y = lerp(side * (1 - Math.min(1, f)), sway, Math.min(1, sel)) + turned * Math.min(1, sel);

      // Pendulum: the rail's acceleration pushes the hem the other way.
      const L = 0.5 + g.height * 0.5;
      const ax = -railAcc * STEP;
      const s = g.swing;
      const acc = -(9.8 / L) * s.x - 2.2 * s.v + (reducedMotion ? 0 : ax / L) * 0.55;
      s.v += acc * dt;
      s.x = clamp(s.x + s.v * dt, -0.32, 0.32);
      const idle = reducedMotion ? 0 : Math.sin(now * (0.8 + g.jitter * 0.15) + g.phase) * 0.014;
      g.pivot.rotation.z = s.x + idle;

      // Drop onto the rope after entering.
      const delay = 0.1 + Math.abs(d) * 0.07;
      spring(g.drop, sinceEnter > delay || reducedMotion ? 0 : 2.2, 7.5, dt);

      const sc = 1 + (FACE_SCALE - 1) * f;
      let big = sc;
      if (sel > 0.001) {
        // As large as the stage allows (top part only on phones, where the panel is a sheet).
        // Fill what can actually be seen: down to the window edge or the top of a sheet.
        const room = (ropeY(selX) - selBottom) * 0.96;
        const maxW = narrow ? visHalfW * 1.5 : visHalfW * 0.85;
        big = clamp(Math.min(room / (-GARMENT_TOP + g.height), maxW), 0.6, 2.8);
      }
      g.root.scale.setScalar(lerp(sc, big, sel));
      g.root.position.set(x, ropeY(x) + g.drop.x, lerp(FACE_FORWARD * Math.min(1, f), SEL_Z, sel));

      const dark = focus === g.index || (focus === null && Math.abs(d) < 0.5);
      if (dark !== g.tagIsDark) {
        g.tagIsDark = dark;
        (g.tag.material as THREE.MeshBasicMaterial).map = dark ? g.tagDark : g.tagLight;
      }
    }

    // Gentle parallax towards the pointer.
    const px = reducedMotion || !pointerNdc ? 0 : pointerNdc.x;
    const py = reducedMotion || !pointerNdc ? 0 : pointerNdc.y;
    parallax.x = lerp(parallax.x, px * 0.22, 1 - Math.exp(-dt * 3));
    parallax.y = lerp(parallax.y, py * 0.08, 1 - Math.exp(-dt * 3));
    camera.position.set(camBase.x + parallax.x, camBase.y + parallax.y, camBase.z);
    camera.lookAt(lookAt.x + parallax.x * 0.3, lookAt.y, lookAt.z);

    renderer.render(scene, camera);
  }

  function setRunning(next: boolean) {
    if (next === running) return;
    running = next;
    if (running) {
      last = 0;
      raf = requestAnimationFrame(frame);
    } else cancelAnimationFrame(raf);
  }

  const onVisibility = () => setRunning(!document.hidden && wantRunning);
  let wantRunning = false;
  document.addEventListener("visibilitychange", onVisibility);

  return {
    setItems: (items) => {
      void setItems(items);
    },
    setSize,
    setImage: (index, image) => {
      void setImage(index, image);
    },
    setTarget: (position, isDragging) => {
      railTarget = position;
      dragging = isDragging;
    },
    setSelected: (index) => {
      if (index !== null) lastSelected = index;
      selected = index;
    },
    turnTo: (index, view) => {
      const g = garments.find((q) => q.index === index);
      if (!g) return;
      // Left side to the camera: turn the piece a quarter round anticlockwise (seen from above).
      const angle = view === "back" ? Math.PI : view === "left" ? Math.PI / 2 : view === "right" ? -Math.PI / 2 : 0;
      g.turnTarget = angle + Math.round((g.turnTarget - angle) / TAU) * TAU;
    },
    spin: (radians) => {
      const g = garments.find((q) => q.index === selected);
      if (g) g.turnTarget += radians;
    },
    screenRect: (index) => {
      const g = garments.find((q) => q.index === index);
      if (!g || !g.root.visible) return null;
      const box = new THREE.Box3().setFromObject(g.front);
      const rect = canvas.getBoundingClientRect();
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let k = 0; k < 8; k++) {
        const v = new THREE.Vector3(
          k & 1 ? box.max.x : box.min.x,
          k & 2 ? box.max.y : box.min.y,
          k & 4 ? box.max.z : box.min.z
        ).project(camera);
        const px = rect.left + ((v.x + 1) / 2) * rect.width;
        const py = rect.top + ((1 - v.y) / 2) * rect.height;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px);
        y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      return new DOMRect(x0, y0, x1 - x0, y1 - y0);
    },
    setSheet: (px) => {
      sheetPx = px;
    },
    setFocus: (index) => {
      externalFocus = index;
    },
    enter: () => {
      if (entered) return;
      entered = true;
      enteredAt = performance.now() / 1000;
    },
    pick: (clientX, clientY) => {
      const p = toNdc(clientX, clientY);
      const hit = hitTest(p.x, p.y);
      return selected !== null && hit !== selected ? null : hit;
    },
    setRunning: (next) => {
      wantRunning = next;
      setRunning(next && !document.hidden);
    },
    dispose: () => {
      setRunning(false);
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      buildToken++;
      garments.forEach(disposeGarment);
      garments = [];
      rope?.geometry.dispose();
      [ropeMat, ropeTex, metal, wood, hookGeo, barGeo, tagGeo, stringGeo, stringMat, envRT, blank].forEach((d) =>
        d.dispose()
      );
      shadowPlane.geometry.dispose();
      (shadowPlane.material as THREE.Material).dispose();
      renderer.dispose();
    },
  };
}
