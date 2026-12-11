/**
 * Cutting a garment photo out of its studio background, and the pixels for its texture.
 * Shared by the 3D rail and a worker (railPrep.worker.ts), so the heavy part can run off the
 * main thread while the intro plays: by the time the rail is built, its photos are ready.
 */

export const GRID_X = 51; // columns of the garment mesh
/**
 * The spotlit piece fills most of the stage, so photos keep up to this many pixels of height
 * (the work happens in a worker, so the full size costs the page nothing).
 */
const MAX_TEX_H = 1600;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export type AnyCanvas = HTMLCanvasElement | OffscreenCanvas | ImageBitmap;
type DrawCanvas = HTMLCanvasElement | OffscreenCanvas;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** An offscreen canvas where there is one (always in a worker), else a page canvas. */
function makeCanvas(w: number, h: number): DrawCanvas {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function context2d(c: DrawCanvas): Ctx {
  return c.getContext("2d", { willReadFrequently: true }) as Ctx;
}

export type Prepared = {
  canvas: AnyCanvas;
  /** Texture pixels, made ahead of time (in the worker). */
  pixels?: Uint8Array<ArrayBuffer>;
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

  // Ragged result: the fill ate into the garment (a white dress on a white backdrop, say), which
  // leaves holes. A clean cut-out has only a few edges per row (body and sleeves).
  let rowsWithCloth = 0;
  let edges = 0;
  for (let y = 0; y < h; y += 2) {
    let prev = 1;
    let rowEdges = 0;
    let cloth = false;
    for (let x = 0; x < w; x++) {
      const r = removed[y * w + x];
      if (r !== prev) rowEdges++;
      prev = r;
      if (!r) cloth = true;
    }
    if (cloth) {
      rowsWithCloth++;
      edges += rowEdges;
    }
  }
  if (rowsWithCloth && edges / rowsWithCloth > 6) return false;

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

/**
 * Whether the photo already has a transparent background: any corner, or more than 5% of the
 * edge pixels, is see-through (so a dress that touches an edge still counts).
 */
function alreadyTransparent(px: Uint8ClampedArray, w: number, h: number): boolean {
  const corners = [0, w - 1, (h - 1) * w, h * w - 1];
  if (corners.some((c) => px[c * 4 + 3] < 250)) return true;
  let clear = 0;
  let total = 0;
  for (let x = 0; x < w; x += 2) {
    clear += +(px[x * 4 + 3] < 250) + +(px[((h - 1) * w + x) * 4 + 3] < 250);
    total += 2;
  }
  for (let y = 0; y < h; y += 2) {
    clear += +(px[y * w * 4 + 3] < 250) + +(px[(y * w + w - 1) * 4 + 3] < 250);
    total += 2;
  }
  return clear / total > 0.05;
}

export function prepare(img: HTMLImageElement | ImageBitmap): Prepared {
  const nw = (img as HTMLImageElement).naturalWidth || img.width || 400;
  const nh = (img as HTMLImageElement).naturalHeight || img.height || 1060;
  const s = Math.min(1, MAX_TEX_H / nh, 1200 / nw);
  const w = Math.max(2, Math.round(nw * s));
  const h = Math.max(2, Math.round(nh * s));

  const src = makeCanvas(w, h);
  const ctx = context2d(src);
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;

  // A cut-out PNG (transparent background) is used exactly as uploaded: no background removal,
  // no edge softening. Only a photo with a solid background is keyed, and a lifestyle photo
  // that can't be keyed hangs as a printed panel.
  const panel = !alreadyTransparent(px, w, h) && !keyBackground(px, w, h);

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
    // the rail has its own hanger. Only a really thin strip counts (a hook is a few percent of
    // the dress's width): a halter neck, tie or narrow collar is part of the dress and stays.
    let widest = 0;
    for (let y = y0; y <= y1; y++) widest = Math.max(widest, rowMax[y] - rowMin[y] + 1);
    if (!panel) {
      const limit = y0 + Math.round((y1 - y0) * 0.12);
      let y = y0;
      while (y < limit && rowMax[y] - rowMin[y] + 1 < widest * 0.07) y++;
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
  const out = makeCanvas(cw, ch);
  const octx = context2d(out); // read back for the texture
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


/**
 * The texture's pixels: the photo, with its edge colours spread out under the transparent
 * background (a transparent pixel is stored as black, and smoothing would mix that black into
 * the dress's edge), rows flipped for WebGL.
 */
export function photoPixels(canvas: DrawCanvas): Uint8Array<ArrayBuffer> {
  const w = canvas.width;
  const h = canvas.height;
  const orig = context2d(canvas).getImageData(0, 0, w, h).data;

  // Fill: average colour first, then ever finer blurred copies, then the photo on top.
  // Shrinking on a canvas averages by coverage, so each copy carries the nearby cloth colour
  // into the empty pixels around it.
  const fill = makeCanvas(w, h);
  const f = context2d(fill);
  f.imageSmoothingEnabled = true;
  f.imageSmoothingQuality = "high";
  const tiny = makeCanvas(1, 1);
  for (let size = 1; size <= 512 && size < Math.max(w, h); size *= 2) {
    const sw = Math.max(1, Math.round((w / Math.max(w, h)) * size));
    const sh = Math.max(1, Math.round((h / Math.max(w, h)) * size));
    tiny.width = sw;
    tiny.height = sh;
    const t = context2d(tiny);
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
  return data;
}

/* ── Preparing photos ahead, in a worker ─────────────────────────── */

type WorkerReply =
  | { id: number; ok: true; prep: Omit<Prepared, "canvas" | "pixels">; bitmap: ImageBitmap; pixels: Uint8Array<ArrayBuffer> }
  | { id: number; ok: false };

/** A few workers side by side (photos are independent), leaving cores for the page. */
let pool: Worker[] | null | undefined;
let turn = 0;
let nextId = 0;
const waiting = new Map<number, (p: Prepared | null) => void>();
const ready = new Map<string, Promise<Prepared | null>>();

function pickWorker(): Worker | null {
  if (pool === undefined) {
    try {
      if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" || typeof createImageBitmap === "undefined") {
        pool = null;
      } else {
        const size = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
        pool = Array.from({ length: size }, () => {
          const w = new Worker(new URL("./railPrep.worker.ts", import.meta.url));
          w.onmessage = (e: MessageEvent<WorkerReply>) => {
            const reply = e.data;
            const done = waiting.get(reply.id);
            waiting.delete(reply.id);
            done?.(reply.ok ? { ...reply.prep, canvas: reply.bitmap, pixels: reply.pixels } : null);
          };
          w.onerror = () => {
            // Broken workers: everyone waiting falls back to the main thread.
            waiting.forEach((done) => done(null));
            waiting.clear();
            pool?.forEach((p) => p.terminate());
            pool = null;
          };
          return w;
        });
      }
    } catch {
      pool = null;
    }
  }
  if (!pool?.length) return null;
  return pool[turn++ % pool.length];
}

/** Starts the workers now (they take a moment to load), before there is any photo for them. */
export function startWorkers() {
  if (pool === undefined) pickWorker();
}

/**
 * Starts cutting out these photos in the background (same URLs the rail will hang). Safe to
 * call while the intro plays: the work happens off the main thread.
 */
export function warmPhotos(urls: string[]) {
  for (const url of urls) void preparedPhoto(url, true);
}

/**
 * The photo at `url`, cut out, if it was warmed up (or `start` is set and a worker exists).
 * Null means: do it on the main thread instead.
 */
export function preparedPhoto(url: string, start = false): Promise<Prepared | null> {
  const known = ready.get(url);
  if (known) return known;
  if (!start) return Promise.resolve(null);
  const w = pickWorker();
  if (!w) return Promise.resolve(null);
  const id = ++nextId;
  const p = new Promise<Prepared | null>((resolve) => {
    waiting.set(id, resolve);
    w.postMessage({ id, url: new URL(url, location.href).href });
  });
  ready.set(url, p);
  // A failure is not remembered: the rail can try again on the main thread.
  void p.then((r) => {
    if (!r) ready.delete(url);
  });
  return p;
}
