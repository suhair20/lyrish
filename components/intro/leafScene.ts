/**
 * Realistic 3D leaf for the opening animation (plain three.js, loaded on demand).
 *
 * The leaf is a real curved surface: a dense grid shaped by an ovate outline, folded along
 * its midrib like a young leaf, then unfolded, cupped, arched and given a wavy margin over
 * time. Colour, vein and micro-surface textures are painted procedurally (no image files),
 * the underside has its own paler material with raised veins, and it is lit like a studio
 * shot (key, fill and rim lights plus a soft room environment for the waxy sheen).
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type LeafScene = {
  /** Start the real-time animation. */
  start: () => void;
  /** Render a single frame at time `t` seconds and stop the clock (used for inspection). */
  renderAt: (t: number) => void;
  dispose: () => void;
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* ── Leaf shape ──────────────────────────────────────────────────── */

/** Plays the whole timeline this much faster than written (it was authored at 1x). */
const SPEED = 2.2;

const LEAF_LENGTH = 2.0;
const LEAF_HALF_WIDTH = 0.62;

/** Half-width of the blade at `v` (0 = base, 1 = tip): ovate, rounded base, drawn-out tip. */
function halfWidth(v: number) {
  const s = Math.sin(Math.PI * Math.pow(v, 0.72));
  let w = LEAF_HALF_WIDTH * Math.pow(Math.max(0, s), 0.9);
  w *= 1 - 0.45 * Math.pow(v, 4);
  return w;
}

type Shape = {
  fold: number; // radians each half is lifted about the midrib
  cup: number; // extra lift toward the margin
  droop: number; // tip bends back (+) or curls forward (-)
  arch: number; // midrib bows toward the viewer
  wave: number; // margin ripple amplitude
};

/* ── Procedural textures ─────────────────────────────────────────── */

type Palette = {
  base: string;
  centre: string;
  edge: string;
  mottle: [string, string];
  net: string;
  vein: string;
  midrib: string;
};

const TOP: Palette = {
  base: "rgb(30,72,26)",
  centre: "rgba(110,150,52,0.2)",
  edge: "rgba(6,26,10,0.5)",
  mottle: ["rgba(78,124,40,0.09)", "rgba(10,36,14,0.1)"],
  net: "rgba(96,140,60,0.045)",
  vein: "rgba(132,170,78,0.34)",
  midrib: "rgba(170,196,104,0.72)",
};

const UNDER: Palette = {
  base: "rgb(70,108,50)",
  centre: "rgba(150,180,110,0.2)",
  edge: "rgba(30,60,26,0.35)",
  mottle: ["rgba(140,170,100,0.08)", "rgba(50,84,40,0.08)"],
  net: "rgba(150,180,115,0.07)",
  vein: "rgba(168,196,128,0.42)",
  midrib: "rgba(196,214,150,0.65)",
};

type VeinLayout = {
  secondaries: { v0: number; side: 1 | -1; reach: number; rise: number }[];
  net: [number, number, number, number][];
  blobs: { u: number; v: number; r: number; tone: 0 | 1 }[];
};

function layoutVeins(seed: number, netPoints: number): VeinLayout {
  const rand = seeded(seed);
  const secondaries: VeinLayout["secondaries"] = [];
  for (const side of [1, -1] as const) {
    let v0 = 0.04 + (side === 1 ? 0 : 0.03);
    while (v0 < 0.86) {
      secondaries.push({ v0, side, reach: 0.4 + rand() * 0.07, rise: 0.13 + rand() * 0.07 + v0 * 0.04 });
      v0 += 0.062 + rand() * 0.04;
    }
  }

  // Fine reticulate network: join scattered points to their nearest neighbours.
  const pts: [number, number][] = [];
  for (let i = 0; i < netPoints; i++) pts.push([rand(), rand()]);
  const net: VeinLayout["net"] = [];
  for (let i = 0; i < pts.length; i++) {
    const near: [number, number][] = [];
    for (let j = 0; j < pts.length; j++) {
      if (i === j) continue;
      const dx = (pts[i][0] - pts[j][0]) * 1.6;
      const dy = pts[i][1] - pts[j][1];
      const d = dx * dx + dy * dy;
      if (near.length < 3) {
        near.push([d, j]);
        near.sort((a, b) => a[0] - b[0]);
      } else if (d < near[2][0]) {
        near[2] = [d, j];
        near.sort((a, b) => a[0] - b[0]);
      }
    }
    for (const [, j] of near) if (j > i) net.push([pts[i][0], pts[i][1], pts[j][0], pts[j][1]]);
  }

  const blobs: VeinLayout["blobs"] = [];
  for (let i = 0; i < 240; i++) {
    blobs.push({ u: rand(), v: rand(), r: 0.02 + rand() * 0.07, tone: rand() > 0.5 ? 1 : 0 });
  }
  return { secondaries, net, blobs };
}

function secondaryPath(ctx: CanvasRenderingContext2D, N: number, s: VeinLayout["secondaries"][number]) {
  const X = (u: number) => u * N;
  const Y = (v: number) => (1 - v) * N;
  const { v0, side, reach, rise } = s;
  ctx.beginPath();
  ctx.moveTo(X(0.5), Y(v0));
  ctx.bezierCurveTo(
    X(0.5 + side * reach * 0.35),
    Y(v0 + rise * 0.15),
    X(0.5 + side * reach * 0.8),
    Y(v0 + rise * 0.5),
    X(0.5 + side * reach),
    Y(v0 + rise)
  );
}

function paintVeins(
  ctx: CanvasRenderingContext2D,
  N: number,
  layout: VeinLayout,
  colours: { net: string; vein: string; midrib: string },
  weight = 1
) {
  const X = (u: number) => u * N;
  const Y = (v: number) => (1 - v) * N;
  ctx.lineCap = "round";

  ctx.strokeStyle = colours.net;
  ctx.lineWidth = (N / 900) * weight;
  ctx.beginPath();
  for (const [u1, v1, u2, v2] of layout.net) {
    ctx.moveTo(X(u1), Y(v1));
    ctx.lineTo(X(u2), Y(v2));
  }
  ctx.stroke();

  ctx.strokeStyle = colours.vein;
  for (const s of layout.secondaries) {
    // Taper: a thick inner stroke near the midrib, a thin one to the margin.
    ctx.lineWidth = (N / 260) * weight * (1 - s.v0 * 0.5);
    secondaryPath(ctx, N, s);
    ctx.stroke();
  }

  ctx.strokeStyle = colours.midrib;
  const steps = 40;
  for (let i = 0; i < steps; i++) {
    const v1 = i / steps;
    const v2 = (i + 1) / steps;
    ctx.lineWidth = lerp(N / 85, N / 500, v1) * weight;
    ctx.beginPath();
    ctx.moveTo(X(0.5), Y(v1));
    ctx.lineTo(X(0.5), Y(v2));
    ctx.stroke();
  }
}

function paintColour(N: number, layout: VeinLayout, p: Palette) {
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = p.base;
  ctx.fillRect(0, 0, N, N);

  // Lighter along the midrib, darker toward the margin.
  const across = ctx.createLinearGradient(0, 0, N, 0);
  across.addColorStop(0, p.edge);
  across.addColorStop(0.3, "rgba(0,0,0,0)");
  across.addColorStop(0.5, p.centre);
  across.addColorStop(0.7, "rgba(0,0,0,0)");
  across.addColorStop(1, p.edge);
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, N, N);

  // Slightly warmer, yellower near the base; deeper toward the tip.
  const along = ctx.createLinearGradient(0, N, 0, 0);
  along.addColorStop(0, "rgba(170,170,70,0.16)");
  along.addColorStop(0.45, "rgba(0,0,0,0)");
  along.addColorStop(1, "rgba(10,40,20,0.18)");
  ctx.fillStyle = along;
  ctx.fillRect(0, 0, N, N);

  for (const b of layout.blobs) {
    const g = ctx.createRadialGradient(b.u * N, (1 - b.v) * N, 0, b.u * N, (1 - b.v) * N, b.r * N);
    g.addColorStop(0, p.mottle[b.tone]);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, N, N);
  }

  // Slight sun-warmth toward the tip and along the margin.
  const tip = ctx.createRadialGradient(N * 0.5, 0, 0, N * 0.5, 0, N * 0.45);
  tip.addColorStop(0, "rgba(120,118,40,0.16)");
  tip.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = tip;
  ctx.fillRect(0, 0, N, N);

  paintVeins(ctx, N, layout, p);

  // A faint paler margin.
  ctx.strokeStyle = "rgba(140,170,80,0.28)";
  ctx.lineWidth = N / 260;
  ctx.beginPath();
  ctx.moveTo(N * 0.004, 0);
  ctx.lineTo(N * 0.004, N);
  ctx.moveTo(N * 0.996, 0);
  ctx.lineTo(N * 0.996, N);
  ctx.stroke();
  return c;
}

/** Height map: veins sunken on the top surface (raised underneath), plus fine grain. */
function paintBump(N: number, layout: VeinLayout, raised: boolean, seed: number) {
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "rgb(128,128,128)";
  ctx.fillRect(0, 0, N, N);
  const ink = raised ? "255,255,255" : "0,0,0";
  paintVeins(
    ctx,
    N,
    layout,
    { net: `rgba(${ink},0.16)`, vein: `rgba(${ink},0.65)`, midrib: `rgba(${ink},0.85)` },
    raised ? 1.25 : 1.1
  );

  const img = ctx.getImageData(0, 0, N, N);
  const rand = seeded(seed);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() - 0.5) * 18;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function canvasTexture(canvas: HTMLCanvasElement, colour: boolean, anisotropy: number) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/* ── Scene ───────────────────────────────────────────────────────── */

export function createLeafScene(canvas: HTMLCanvasElement, opts: { lite?: boolean } = {}): LeafScene {
  const lite = !!opts.lite;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.75 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 0.95, 5.2);
  camera.lookAt(0, 0.52, 0);

  // Soft studio lighting: warm key, ivory fill, cool-warm rim from behind.
  scene.add(new THREE.HemisphereLight(0xfff6e6, 0xb8a684, 0.5));
  const key = new THREE.DirectionalLight(0xfff1dc, 2.6);
  key.position.set(-3.2, 3.6, 3.0);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xfff4e0, 1.7);
  rim.position.set(2.4, 1.8, -3.2);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xf3ffe8, 0.45);
  fill.position.set(3, -1, 2.5);
  scene.add(fill);

  /* Textures */
  const N = lite ? 768 : 1024;
  const layout = layoutVeins(7, lite ? 520 : 820);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const topMap = canvasTexture(paintColour(N, layout, TOP), true, aniso);
  const underMap = canvasTexture(paintColour(N, layout, UNDER), true, aniso);
  const topBump = canvasTexture(paintBump(N, layout, false, 11), false, aniso);
  const underBump = canvasTexture(paintBump(N, layout, true, 13), false, aniso);

  /* Leaf geometry: a (segU+1) × (segV+1) grid over the blade */
  const segU = lite ? 40 : 56;
  const segV = lite ? 72 : 104;
  const count = (segU + 1) * (segV + 1);
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const flat = new Float32Array(count * 2); // (signed distance from midrib, v)
  for (let j = 0; j <= segV; j++) {
    const v = j / segV;
    for (let i = 0; i <= segU; i++) {
      const u = -1 + (2 * i) / segU;
      const k = j * (segU + 1) + i;
      const side = u >= 0 ? 1 : -1;
      // Slight asymmetry and a fine wavy margin so the outline isn't machine-perfect.
      const margin = 1 + 0.012 * Math.sin(v * 95 + (side > 0 ? 0 : 1.3)) * Math.pow(Math.abs(u), 6);
      const hw = halfWidth(v) * (side > 0 ? 1 : 0.95) * margin;
      flat[k * 2] = u * hw;
      flat[k * 2 + 1] = v;
      uvs[k * 2] = (u + 1) / 2;
      uvs[k * 2 + 1] = v;
    }
  }
  const indices: number[] = [];
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * (segU + 1) + i;
      const b = a + 1;
      const d = a + (segU + 1);
      const c = d + 1;
      indices.push(a, b, d, b, c, d);
    }
  }
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setIndex(indices);
  leafGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  leafGeo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));

  function shapeLeaf(s: Shape) {
    for (let k = 0; k < count; k++) {
      const x0 = flat[k * 2];
      const v = flat[k * 2 + 1];
      const d = Math.abs(x0);
      const side = x0 >= 0 ? 1 : -1;
      const hw = halfWidth(v) + 1e-5;
      const rel = Math.min(1, d / hw);

      // Fold about the midrib, lifting more toward the margin (cupping).
      const ang = s.fold + s.cup * Math.pow(d / LEAF_HALF_WIDTH, 1.3);
      let x = side * d * Math.cos(ang);
      let z = d * Math.sin(ang);

      // Midrib: bowed toward the viewer, tip bending back (or curled forward while young).
      z += s.arch * Math.sin(Math.PI * v) - s.droop * Math.pow(v, 2.4);
      // Margin ripple and the sunken midrib channel.
      z += s.wave * Math.pow(rel, 3) * hw * Math.sin(v * 15 + side * 1.3);
      z -= 0.012 * Math.exp(-Math.pow(d / 0.03, 2));
      // Midrib bows slightly sideways, so the leaf isn't mirror-perfect.
      x += 0.07 * Math.sin(Math.PI * v * 0.9) * v;

      positions[k * 3] = x;
      positions[k * 3 + 1] = v * LEAF_LENGTH;
      positions[k * 3 + 2] = z;
    }
    leafGeo.attributes.position.needsUpdate = true;
    leafGeo.computeVertexNormals();
    leafGeo.computeBoundingSphere();
  }

  const topMat = new THREE.MeshPhysicalMaterial({
    map: topMap,
    bumpMap: topBump,
    bumpScale: 1.6,
    roughness: 0.44,
    metalness: 0,
    clearcoat: 0.55,
    clearcoatRoughness: 0.28,
    sheen: 0.12,
    sheenColor: new THREE.Color(0x9fbf78),
    sheenRoughness: 0.7,
    envMapIntensity: 0.55,
    side: THREE.FrontSide,
  });
  const underMat = new THREE.MeshStandardMaterial({
    map: underMap,
    bumpMap: underBump,
    bumpScale: 2.2,
    roughness: 0.72,
    metalness: 0,
    envMapIntensity: 0.45,
    side: THREE.BackSide,
  });
  const leafTop = new THREE.Mesh(leafGeo, topMat);
  const leafUnder = new THREE.Mesh(leafGeo, underMat);

  const leaf = new THREE.Group();
  leaf.add(leafTop, leafUnder);
  leaf.rotation.x = -0.5; // lean back so the top surface catches the key light

  /* Stem: a tapered tube that grows from the bottom */
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.03, -0.6, 0.04),
    new THREE.Vector3(0.0, -0.38, 0.03),
    new THREE.Vector3(-0.012, -0.16, 0.01),
    new THREE.Vector3(0.0, 0.0, 0.0),
  ]);
  const stemSeg = 48;
  const stemRadial = 10;
  const stemGeo = new THREE.TubeGeometry(stemCurve, stemSeg, 0.024, stemRadial, false);
  {
    const p = stemGeo.attributes.position as THREE.BufferAttribute;
    const centre = new THREE.Vector3();
    for (let i = 0; i <= stemSeg; i++) {
      stemCurve.getPointAt(i / stemSeg, centre);
      const taper = lerp(1.15, 0.7, i / stemSeg);
      for (let r = 0; r <= stemRadial; r++) {
        const k = i * (stemRadial + 1) + r;
        p.setXYZ(
          k,
          centre.x + (p.getX(k) - centre.x) * taper,
          centre.y + (p.getY(k) - centre.y) * taper,
          centre.z + (p.getZ(k) - centre.z) * taper
        );
      }
    }
    stemGeo.computeVertexNormals();
  }
  const stemMat = new THREE.MeshPhysicalMaterial({
    color: 0x3c6a27,
    roughness: 0.5,
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
    sheen: 0.3,
    sheenColor: new THREE.Color(0xd8e8b0),
    envMapIntensity: 0.5,
  });
  const stem = new THREE.Mesh(stemGeo, stemMat);
  const stemIndexCount = stemGeo.index!.count;

  const plant = new THREE.Group();
  plant.add(stem, leaf);
  scene.add(plant);

  /* Soft contact shadow on the ivory "floor" */
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  {
    const g = shadowCanvas.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(70,55,30,0.55)");
    grad.addColorStop(0.5, "rgba(70,55,30,0.2)");
    grad.addColorStop(1, "rgba(70,55,30,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0 });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.75), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.08, -0.72, -0.05);
  scene.add(shadow);

  /* Timeline */
  let lastShapeKey = "";
  function update(t: number) {
    const stemP = easeOutCubic(clamp01(t / 0.95));
    stem.geometry.setDrawRange(0, Math.max(0, Math.floor(stemP * stemSeg)) * stemRadial * 6);

    const grow = easeOutCubic(clamp01((t - 0.55) / 1.9));
    const unfold = easeInOutCubic(clamp01((t - 0.75) / 1.8));
    const settled = clamp01((t - 2.4) / 0.8);

    const shape: Shape = {
      fold: lerp(1.42, 0.3, unfold),
      cup: lerp(0.5, 0.42, unfold),
      droop: lerp(-0.42, 0.3, unfold),
      arch: lerp(0.02, 0.1, unfold),
      wave: lerp(0.0, 0.04, unfold),
    };
    const shapeKey = `${shape.fold.toFixed(4)}`;
    if (shapeKey !== lastShapeKey) {
      shapeLeaf(shape);
      lastShapeKey = shapeKey;
    }

    leaf.visible = t > 0.5;
    leaf.scale.setScalar(0.04 + 0.96 * grow);
    // Turns from side-on (folded) to face the light as it opens, then drifts gently.
    leaf.rotation.y = lerp(-0.85, -0.32, unfold) + 0.22 * Math.sin((t - 2.2) * 0.9) * settled;
    leaf.rotation.z = lerp(0.22, -0.05, unfold) + 0.04 * Math.sin(t * 0.7) * settled;

    plant.position.y = 0.05 * Math.sin((t - 2.2) * 1.5) * settled;
    plant.rotation.y = 0.08 * Math.sin(t * 0.6) * settled;

    const s = 0.35 + 0.65 * grow;
    shadow.scale.set(s * (1 - 0.06 * Math.sin((t - 2.2) * 1.5) * settled), s, 1);
    shadowMat.opacity = 0.55 * clamp01(t / 0.6) * (0.6 + 0.4 * grow);
  }

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  let raf = 0;
  let t0 = 0;
  let running = false;
  function frame(now: number) {
    if (!running) return;
    if (!t0) t0 = now;
    const t = ((now - t0) / 1000) * SPEED;
    update(t);
    renderer.render(scene, camera);
    if (t < 8) raf = requestAnimationFrame(frame);
  }

  // Compile shaders and draw the first (empty) frame up front so the start is smooth.
  update(0);
  renderer.compile(scene, camera);
  renderer.render(scene, camera);

  return {
    start() {
      if (running) return;
      running = true;
      t0 = 0;
      raf = requestAnimationFrame(frame);
    },
    renderAt(t: number) {
      running = false;
      cancelAnimationFrame(raf);
      update(t);
      renderer.render(scene, camera);
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      leafGeo.dispose();
      stemGeo.dispose();
      shadow.geometry.dispose();
      [topMat, underMat, stemMat, shadowMat].forEach((m) => m.dispose());
      [topMap, underMap, topBump, underBump, shadowTex].forEach((t) => t.dispose());
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
