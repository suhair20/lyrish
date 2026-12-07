/**
 * Dress artwork for the 3D rail: each product is drawn as the garment alone, flat on a hanger,
 * in its own colour and print, so the rail reads like a real clothes line even when the
 * product photos show models. Returns standalone SVG on a transparent background; the rail
 * cuts it out and gives it thickness.
 *
 * Styles: Pakistani (embroidered kaftan, straight kurta, anarkali, A-line kurti; with gold
 * embroidery) and western
 * (slip, wrap, tiered maxi, shirt dress). Drawn in a 400-wide box, shoulders at the top.
 */

export type DressStyle = "kaftan" | "kurta" | "anarkali" | "aline" | "tiered" | "slip" | "wrap" | "shirt";
/** "butti": small embroidered motifs scattered over the cloth, in the embroidery thread colour. */
export type DressPrint = "none" | "floral" | "paisley" | "block" | "butti";
export type DressSpec = {
  style: DressStyle;
  color: string;
  print: DressPrint;
  embroidery: boolean;
  collar?: boolean;
};

/* ── Colour helpers ──────────────────────────────────────────────── */

type RGB = [number, number, number];
const toRgb = (hex: string): RGB => {
  const h = hex.replace("#", "");
  const v = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "0").slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) || 0) as RGB;
};
const toHex = ([r, g, b]: RGB) =>
  "#" + [r, g, b].map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number) => {
  const x = toRgb(a);
  const y = toRgb(b);
  return toHex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as RGB);
};
/** t > 0 lightens towards white, t < 0 darkens towards black. */
const shade = (hex: string, t: number) => (t >= 0 ? mix(hex, "#FFFFFF", t) : mix(hex, "#000000", -t));
const lum = (hex: string) => {
  const [r, g, b] = toRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};
const hueOf = (hex: string) => {
  const [r, g, b] = toRgb(hex).map((c) => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return h * 60;
};

/* ── Picking a dress for a product ───────────────────────────────── */

const COLOR_WORDS: [RegExp, string][] = [
  [/\bivory|cream|off.?white|pearl\b/i, "#F1E9DA"],
  [/\bwhite|chikan/i, "#F6F3EE"],
  [/\bblack|noir\b/i, "#1F1D1F"],
  [/\bindigo|navy\b/i, "#2E3A6E"],
  [/\bdenim\b/i, "#5B7FA6"],
  [/\bblue|sky\b/i, "#6C8FC7"],
  [/\bteal|peacock\b/i, "#1F6F78"],
  [/\bemerald|bottle\b/i, "#1F6B4F"],
  [/\bforest|olive\b/i, "#355E3B"],
  [/\bsage|mint|pista\b/i, "#9DB59A"],
  [/\bgreen\b/i, "#3F7D55"],
  [/\bmarigold|mustard|haldi\b/i, "#E3A72F"],
  [/\byellow|lemon\b/i, "#EBC94A"],
  [/\bsunset|orange|rust\b/i, "#D9733B"],
  [/\bpeach|coral\b/i, "#F0A98A"],
  [/\bblush|baby pink\b/i, "#EDBDC0"],
  [/\brose|pink\b/i, "#D9758A"],
  [/\bmaroon|wine|burgundy\b/i, "#6E1F2E"],
  [/\bred|scarlet\b/i, "#B3262E"],
  [/\blavender|lilac\b/i, "#B6A3D3"],
  [/\bpurple|plum\b/i, "#6B3F7A"],
  [/\bbeige|sand|nude\b/i, "#D9C4A5"],
  [/\bchampagne|gold\b/i, "#E2CDA0"],
  [/\bgrey|gray|silver\b/i, "#A7A7A9"],
  [/\bbrown|chocolate|coffee\b/i, "#6A4632"],
];
const FALLBACK_COLORS = ["#D9758A", "#355E3B", "#F1E9DA", "#2E3A6E", "#E3A72F", "#6E1F2E", "#9DB59A", "#1F1D1F"];

export function dressSpecFor(
  product: { name: string; colors?: { hex: string }[] },
  index: number
): DressSpec {
  const name = product.name || "";
  const has = (re: RegExp) => re.test(name);

  let style: DressStyle;
  if (has(/kaftan|caftan|abaya|jalabiya|jalabiyah|farasha/i)) style = "kaftan";
  else if (has(/anarkali|frock|gown|lehenga/i)) style = "anarkali";
  else if (has(/slip|satin|cami|silk dress/i)) style = "slip";
  else if (has(/wrap/i)) style = "wrap";
  else if (has(/shirt ?dress|shirt/i)) style = "shirt";
  else if (has(/tier|maxi|ruffle/i)) style = "tiered";
  else if (has(/a.?line|kurti|tunic|short/i)) style = "aline";
  else if (has(/kurta|shalwar|salwar|suit|co.?ord|set/i)) style = "kurta";
  else if (has(/dress|midi|western/i)) style = (["wrap", "tiered", "slip", "shirt"] as const)[index % 4];
  else style = (["kurta", "anarkali", "aline", "wrap", "tiered", "slip"] as const)[index % 6];

  const named = COLOR_WORDS.find(([re]) => re.test(name))?.[1];
  const color = product.colors?.[0]?.hex || named || FALLBACK_COLORS[index % FALLBACK_COLORS.length];

  const print: DressPrint = has(/zari|butti|sequin|embroider|kaftan|caftan|abaya/i) && !has(/paisley|floral|block/i)
    ? "butti"
    : has(/paisley|ikat|bandhani/i)
    ? "paisley"
    : has(/floral|flower|garden|bloom|rose garden|botanical/i)
      ? "floral"
      : has(/block|print|dabu|ajrakh|bagru/i)
        ? "block"
        : "none";

  const eastern = style === "kaftan" || style === "kurta" || style === "anarkali" || style === "aline" || has(/kurti|kurta|yoke/i);
  return { style, color, print, embroidery: eastern, collar: has(/mandarin|collar/i) };
}

/* ── Geometry ────────────────────────────────────────────────────── */

type Geometry = {
  H: number;
  torso: string;
  /** Left sleeve; the right one is its mirror image. */
  sleeve?: string;
  cuff?: string;
  /** Inside of the back, seen through the neckline. */
  back: string;
  neckline?: string;
  placket?: string;
  folds: string[];
  seams: string[];
  bands: [number, number][];
  /** Embroidered panel around the neck (filled with the embroidery pattern). */
  yoke?: string;
  extras?: (c: Colors) => string;
};

type Colors = { base: string; dark: string; deep: string; light: string; emb: string };

/** Mirror an absolute path (M/L/C/Q/Z with x y pairs) across the centre line. */
function mirror(d: string) {
  let isX = true;
  return d.replace(/[A-Za-z]|-?\d*\.?\d+/g, (tok) => {
    if (/[A-Za-z]/.test(tok)) {
      isX = true;
      return tok;
    }
    const v = parseFloat(tok);
    const out = isX ? 400 - v : v;
    isX = !isX;
    return String(out);
  });
}

const fan = (n: number, x0: number, x1: number, y0: number, xb0: number, xb1: number, y1: number) =>
  Array.from({ length: n }, (_, k) => {
    const t = n === 1 ? 0.5 : k / (n - 1);
    const a = x0 + (x1 - x0) * t;
    const b = xb0 + (xb1 - xb0) * t;
    return `M${a} ${y0} Q${(a + b) / 2 + (t - 0.5) * 6} ${(y0 + y1) / 2} ${b} ${y1}`;
  });

const SLEEVE_34 = "M100 58 C86 64 78 78 74 96 L58 336 Q78 346 100 340 L110 160 C110 116 106 84 100 58 Z";
const CUFF_34 = "M58 336 Q78 346 100 340 L101 314 Q80 320 60 310 Z";
const NECK = "M160 30 C170 70 230 70 240 30";

const GEOMETRY: Record<DressStyle, Geometry> = {
  kaftan: {
    H: 1000,
    torso:
      "M160 30 C150 34 118 46 100 58 L104 170 C100 420 86 720 72 976 Q200 996 328 976 C314 720 300 420 296 170 L300 58 C282 46 250 34 240 30 C230 74 170 74 160 30 Z",
    sleeve: "M100 58 C82 64 66 84 58 112 L16 432 Q62 454 110 438 L110 170 C110 120 106 84 100 58 Z",
    cuff: "M16 432 Q62 454 110 438 L110 392 Q64 408 22 388 Z",
    back: "M150 26 Q200 40 250 26 L252 130 L148 130 Z",
    neckline: NECK,
    placket: "M200 74 L200 900",
    yoke: "M160 30 C170 74 230 74 240 30 C252 36 262 40 268 44 C262 120 238 176 200 196 C162 176 138 120 132 44 C138 40 148 36 160 30 Z",
    folds: ["M136 160 Q128 560 112 978", "M170 200 Q166 580 160 988", "M232 200 Q236 580 242 988", "M266 160 Q274 560 290 978"],
    seams: [],
    bands: [[886, 1000]],
  },
  kurta: {
    H: 900,
    torso:
      "M160 30 C150 34 118 46 100 58 L104 160 C108 420 102 640 96 850 Q200 866 304 850 C298 640 292 420 296 160 L300 58 C282 46 250 34 240 30 C230 70 170 70 160 30 Z",
    sleeve: SLEEVE_34,
    cuff: CUFF_34,
    back: "M150 26 Q200 40 250 26 L252 120 L148 120 Z",
    neckline: NECK,
    placket: "M200 66 L200 214",
    folds: ["M138 120 Q134 480 128 846", "M172 110 Q170 480 166 852", "M232 110 Q234 480 238 852", "M266 120 Q270 480 274 846"],
    seams: ["M101 724 L98 850", "M299 724 L302 850"],
    bands: [[792, 870]],
  },
  anarkali: {
    H: 1000,
    torso:
      "M160 30 C150 34 118 46 100 58 L108 150 C112 200 118 236 124 262 C92 480 44 740 22 968 Q200 1004 378 968 C356 740 308 480 276 262 C282 236 288 200 292 150 L300 58 C282 46 250 34 240 30 C230 72 170 72 160 30 Z",
    sleeve: "M100 58 C86 66 78 80 74 100 L60 470 Q78 480 96 474 L112 150 C111 110 106 82 100 58 Z",
    cuff: "M60 470 Q78 480 96 474 L98 444 Q80 450 62 442 Z",
    back: "M150 26 Q200 40 250 26 L252 120 L148 120 Z",
    neckline: NECK,
    folds: fan(11, 130, 270, 272, 34, 366, 972),
    seams: ["M124 262 Q200 276 276 262"],
    bands: [
      [252, 278],
      [900, 1004],
    ],
  },
  aline: {
    H: 760,
    torso:
      "M160 30 C150 34 118 46 100 58 L104 160 C100 330 84 540 66 712 Q200 736 334 712 C316 540 300 330 296 160 L300 58 C282 46 250 34 240 30 C230 70 170 70 160 30 Z",
    sleeve: SLEEVE_34,
    cuff: CUFF_34,
    back: "M150 26 Q200 40 250 26 L252 120 L148 120 Z",
    neckline: NECK,
    placket: "M200 66 L200 164",
    folds: ["M148 200 Q128 460 108 716", "M180 190 Q172 470 160 724", "M222 190 Q230 470 240 724", "M254 200 Q274 460 292 716"],
    seams: [],
    bands: [[668, 740]],
  },
  tiered: {
    H: 1000,
    torso:
      "M160 30 C150 34 120 46 104 58 L108 150 L114 232 L98 470 L78 726 L50 986 Q200 1004 350 986 L322 726 L302 470 L286 232 L292 150 L296 58 C280 46 250 34 240 30 L238 84 L162 84 Z",
    sleeve: "M104 58 C76 60 60 92 64 132 Q86 146 110 136 L108 92 C108 76 106 66 104 58 Z",
    back: "M150 26 L250 26 L250 120 L150 120 Z",
    folds: [
      ...fan(8, 124, 276, 238, 110, 290, 466),
      ...fan(10, 104, 296, 476, 88, 312, 722),
      ...fan(12, 86, 314, 732, 60, 340, 990),
    ],
    seams: ["M114 232 Q200 242 286 232", "M98 470 Q200 482 302 470", "M78 726 Q200 740 322 726"],
    bands: [],
  },
  slip: {
    H: 920,
    torso: "M128 112 L136 160 C122 380 102 620 82 890 Q200 912 318 890 C298 620 278 380 264 160 L272 112 Q236 150 200 172 Q164 150 128 112 Z",
    back: "M128 106 Q200 124 272 106 L270 210 L130 210 Z",
    folds: [
      "M146 130 Q200 210 254 130",
      "M150 210 Q138 540 118 894",
      "M184 220 Q180 560 174 902",
      "M222 220 Q228 560 238 902",
      "M254 210 Q268 540 288 894",
    ],
    seams: [],
    bands: [],
    extras: (c) => `
      <path d="M142 10 L131 116" stroke="${c.dark}" stroke-width="5" stroke-linecap="round"/>
      <path d="M258 10 L269 116" stroke="${c.dark}" stroke-width="5" stroke-linecap="round"/>`,
  },
  wrap: {
    H: 860,
    torso:
      "M160 30 C150 34 118 46 100 58 L106 150 C110 220 116 270 120 300 C98 480 78 680 64 832 Q190 860 338 826 C322 680 302 480 280 300 C284 270 290 220 294 150 L300 58 C282 46 250 34 240 30 L200 232 Z",
    sleeve: "M100 58 C80 64 58 100 50 166 Q78 182 108 170 L108 110 C106 88 104 70 100 58 Z",
    back: "M150 26 Q200 40 250 26 L250 250 L150 250 Z",
    folds: ["M150 330 Q120 600 96 834", "M190 330 Q180 600 170 846", "M262 330 Q284 600 302 836", "M226 330 Q240 600 262 840"],
    seams: ["M240 30 L200 232", "M228 314 C252 500 292 700 330 828"],
    bands: [],
    extras: (c) => `
      <path d="M120 292 Q200 302 280 292 L281 314 Q200 324 119 314 Z" fill="${c.dark}"/>
      <path d="M252 306 C262 360 268 420 262 486 L246 484 C250 420 246 362 236 310 Z" fill="${c.dark}"/>
      <path d="M236 310 C238 362 232 414 220 456 L206 450 C218 404 222 358 222 310 Z" fill="${c.deep}"/>
      <ellipse cx="238" cy="304" rx="15" ry="12" fill="${c.dark}"/>`,
  },
  shirt: {
    H: 880,
    torso:
      "M160 30 C150 34 118 46 100 58 L104 160 C108 230 112 290 116 330 C102 500 88 680 78 820 Q140 852 200 838 Q260 852 322 820 C312 680 298 500 284 330 C288 290 292 230 296 160 L300 58 C282 46 250 34 240 30 C230 60 170 60 160 30 Z",
    sleeve: "M100 58 C84 64 72 84 66 112 L56 200 Q80 210 106 204 L110 130 C108 96 104 76 100 58 Z",
    cuff: "M56 200 Q80 210 106 204 L107 186 Q82 192 58 182 Z",
    back: "M150 26 Q200 40 250 26 L250 110 L150 110 Z",
    placket: "M200 62 L200 836",
    folds: ["M150 360 Q136 600 120 826", "M180 360 Q176 600 170 836", "M226 360 Q228 600 232 836", "M256 360 Q266 600 282 826"],
    seams: [],
    bands: [],
    extras: (c) => `
      <path d="M160 30 L198 66 L172 94 L146 40 Z" fill="${shade(c.base, 0.06)}" stroke="${c.deep}" stroke-opacity="0.35"/>
      <path d="M240 30 L202 66 L228 94 L254 40 Z" fill="${shade(c.base, 0.06)}" stroke="${c.deep}" stroke-opacity="0.35"/>
      ${[112, 176, 240, 420, 500, 580, 660, 740]
        .map((y) => `<circle cx="200" cy="${y}" r="4.2" fill="${shade(c.base, 0.35)}" stroke="${c.deep}" stroke-opacity="0.4"/>`)
        .join("")}
      <path d="M116 322 Q200 332 284 322 L285 346 Q200 356 115 346 Z" fill="${c.dark}"/>
      <rect x="186" y="324" width="28" height="26" rx="4" fill="none" stroke="#C9A24F" stroke-width="4"/>`,
  },
};

/* ── Prints and embroidery ───────────────────────────────────────── */

function printPattern(id: string, kind: DressPrint, c: Colors) {
  const light = lum(c.base) > 0.55;
  const ink = light ? shade(c.base, -0.5) : shade(c.base, 0.6);
  const ink2 = light ? mix(c.base, "#2E3A6E", 0.55) : mix(c.base, "#F3E3C0", 0.65);
  const leaf = Math.abs(hueOf(c.base) - 130) < 40 ? "#E9C46A" : "#4F7A4A";
  if (kind === "floral") {
    const flower = (x: number, y: number, r: number, col: string) =>
      Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2;
        return `<circle cx="${(x + Math.cos(a) * r).toFixed(1)}" cy="${(y + Math.sin(a) * r).toFixed(1)}" r="${r * 0.72}" fill="${col}"/>`;
      }).join("") + `<circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="#E8C468"/>`;
    return `<pattern id="${id}" width="72" height="72" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
      <ellipse cx="34" cy="20" rx="9" ry="4" fill="${leaf}" transform="rotate(35 34 20)"/>
      <ellipse cx="60" cy="56" rx="8" ry="3.6" fill="${leaf}" transform="rotate(-30 60 56)"/>
      ${flower(18, 18, 6.5, ink)}${flower(54, 46, 5, ink2)}
      <circle cx="40" cy="64" r="2.4" fill="${ink}"/><circle cx="8" cy="50" r="2" fill="${ink2}"/>
    </pattern>`;
  }
  if (kind === "paisley") {
    const drop = (x: number, y: number, s: number, rot: number, col: string) =>
      `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
        <path d="M0 10 C-12 0 -8 -20 8 -18 C22 -16 20 2 10 8 C6 11 4 16 6 22 C2 20 0 15 0 10 Z" fill="${col}"/>
        <path d="M2 6 C-5 0 -3 -12 7 -11 C15 -10 13 0 7 4" fill="none" stroke="${c.base}" stroke-width="1.6"/>
        <circle cx="6" cy="-4" r="2" fill="#E8C468"/>
      </g>`;
    return `<pattern id="${id}" width="80" height="80" patternUnits="userSpaceOnUse">
      ${drop(22, 26, 1, -20, ink)}${drop(60, 64, 0.8, 160, ink2)}
      <circle cx="58" cy="18" r="2.2" fill="${ink2}"/><circle cx="20" cy="66" r="2.2" fill="${ink}"/>
    </pattern>`;
  }
  if (kind === "butti") {
    // little hand-embroidered motifs: a four-petal flower and a leaf sprig, in the thread colour
    const t = c.emb;
    const flower = (x: number, y: number) =>
      [0, 90, 180, 270]
        .map((a) => `<ellipse cx="${x}" cy="${y - 4}" rx="2.3" ry="4" fill="${t}" transform="rotate(${a} ${x} ${y})"/>`)
        .join("") + `<circle cx="${x}" cy="${y}" r="1.8" fill="${c.base}"/>`;
    return `<pattern id="${id}" width="64" height="76" patternUnits="userSpaceOnUse">
      ${flower(16, 18)}${flower(48, 56)}
      <path d="M44 12 q4 -6 8 0 M48 12 v8" fill="none" stroke="${t}" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M12 54 q4 -6 8 0 M16 54 v8" fill="none" stroke="${t}" stroke-width="1.4" stroke-linecap="round"/>
    </pattern>`;
  }
  // block print: small stamped florets on a grid, every other row offset
  const stamp = (x: number, y: number, col: string) =>
    `<circle cx="${x}" cy="${y}" r="2.6" fill="${col}"/>` +
    [0, 90, 180, 270]
      .map((a) => {
        const r = (a * Math.PI) / 180;
        return `<circle cx="${(x + Math.cos(r) * 5).toFixed(1)}" cy="${(y + Math.sin(r) * 5).toFixed(1)}" r="2.4" fill="${col}"/>`;
      })
      .join("");
  return `<pattern id="${id}" width="44" height="44" patternUnits="userSpaceOnUse">
    ${stamp(11, 11, ink)}${stamp(33, 33, ink2)}
  </pattern>`;
}

function embroideryPattern(id: string, c: Colors) {
  return `<pattern id="${id}" width="26" height="26" patternUnits="userSpaceOnUse">
    <path d="M13 3 L21 13 L13 23 L5 13 Z" fill="none" stroke="${c.emb}" stroke-width="1.6"/>
    <circle cx="13" cy="13" r="2.4" fill="${c.emb}"/>
    <circle cx="0" cy="0" r="1.6" fill="${c.emb}"/><circle cx="26" cy="0" r="1.6" fill="${c.emb}"/>
    <circle cx="0" cy="26" r="1.6" fill="${c.emb}"/><circle cx="26" cy="26" r="1.6" fill="${c.emb}"/>
  </pattern>`;
}

/* ── Drawing ─────────────────────────────────────────────────────── */

let seq = 0;

/** Standalone SVG for one dress. `scale` sets the pixel size it rasterises at. */
export function dressSvg(spec: DressSpec, scale = 1.6): string {
  const g = GEOMETRY[spec.style];
  const id = `dr${++seq}`;
  const base = spec.color;
  const goldClash = Math.abs(hueOf(base) - 42) < 18 && lum(base) > 0.45;
  const c: Colors = {
    base,
    dark: shade(base, -0.16),
    deep: shade(base, -0.42),
    light: shade(base, 0.22),
    emb: goldClash ? "#7A1F2B" : lum(base) > 0.72 ? "#B08A3E" : "#D8B36A",
  };
  const satin = spec.style === "slip";
  const sleeves = g.sleeve ? [g.sleeve, mirror(g.sleeve)] : [];
  const cuffs = g.cuff ? [g.cuff, mirror(g.cuff)] : [];
  const W = 400;
  const H = g.H;

  const fill = (d: string, clip: string) => `
    <path d="${d}" fill="${base}"/>
    ${spec.print !== "none" ? `<path d="${d}" fill="url(#${id}-print)" opacity="0.92"/>` : ""}
    <path d="${d}" fill="url(#${id}-cyl)"/>
    <rect width="${W}" height="${H}" fill="#000" filter="url(#${id}-grain)" clip-path="url(#${clip})" opacity="0.55"/>`;

  const foldStrokes = (paths: string[], clip: string, width = 16) => `
    <g clip-path="url(#${clip})" fill="none" stroke-linecap="round">
      <g filter="url(#${id}-soft)" stroke="rgba(0,0,0,0.26)" stroke-width="${width}">${paths.map((p) => `<path d="${p}"/>`).join("")}</g>
      <g filter="url(#${id}-soft)" stroke="rgba(255,255,255,${satin ? 0.34 : 0.17})" stroke-width="${width * 0.6}" transform="translate(${width * 0.75} 0)">${paths
        .map((p) => `<path d="${p}"/>`)
        .join("")}</g>
    </g>`;

  const embBands =
    spec.embroidery && g.bands.length
      ? `<g clip-path="url(#${id}-torso)">${g.bands
          .map(
            ([y1, y2]) => `
          <rect x="0" y="${y1}" width="${W}" height="${y2 - y1}" fill="${shade(base, lum(base) > 0.5 ? -0.08 : 0.08)}" opacity="0.6"/>
          <rect x="0" y="${y1}" width="${W}" height="${y2 - y1}" fill="url(#${id}-emb)"/>
          <path d="M0 ${y1 + 3} H${W} M0 ${y2 - 3} H${W}" stroke="${c.emb}" stroke-width="2.4" stroke-dasharray="1 4" stroke-linecap="round"/>`
          )
          .join("")}</g>`
      : "";

  const yoke =
    spec.embroidery && g.yoke
      ? `<path d="${g.yoke}" fill="${shade(base, lum(base) > 0.5 ? -0.06 : 0.06)}" opacity="0.55"/>
         <path d="${g.yoke}" fill="url(#${id}-emb)"/>
         <path d="${g.yoke}" fill="none" stroke="${c.emb}" stroke-width="5" stroke-opacity="0.8"/>
         <path d="${g.yoke}" fill="none" stroke="${c.emb}" stroke-width="2.4" stroke-dasharray="1 5" stroke-linecap="round" transform="translate(200 105) scale(1.12) translate(-200 -105)"/>`
      : "";

  const neckEmb =
    spec.embroidery && g.neckline
      ? `<path d="${g.neckline}" fill="none" stroke="${c.emb}" stroke-width="9" stroke-opacity="0.5" transform="translate(0 7)"/>
         <path d="${g.neckline}" fill="none" stroke="${c.emb}" stroke-width="3" stroke-dasharray="1 5" stroke-linecap="round" transform="translate(0 14)"/>
         ${g.placket ? `<path d="${g.placket}" stroke="${c.emb}" stroke-width="6" stroke-opacity="0.55"/><path d="${g.placket}" stroke="${c.emb}" stroke-width="2.4" stroke-dasharray="1 5" stroke-linecap="round" transform="translate(8 0)"/><path d="${g.placket}" stroke="${c.emb}" stroke-width="2.4" stroke-dasharray="1 5" stroke-linecap="round" transform="translate(-8 0)"/>` : ""}`
      : g.placket && spec.style !== "shirt"
        ? `<path d="${g.placket}" stroke="${c.deep}" stroke-opacity="0.35" stroke-width="1.6"/>`
        : "";

  const collar = spec.collar
    ? `<path d="M162 30 L162 12 Q200 4 238 12 L238 30 Q200 40 162 30 Z" fill="${c.dark}" stroke="${spec.embroidery ? c.emb : c.deep}" stroke-width="2" stroke-opacity="0.8"/>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${Math.round(W * scale)}" height="${Math.round(H * scale)}">
  <defs>
    <clipPath id="${id}-torso"><path d="${g.torso}"/></clipPath>
    ${sleeves.map((s, i) => `<clipPath id="${id}-sl${i}"><path d="${s}"/></clipPath>`).join("")}
    <linearGradient id="${id}-cyl" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#000" stop-opacity="0.32"/>
      <stop offset="0.16" stop-color="#000" stop-opacity="0.06"/>
      <stop offset="0.42" stop-color="#FFF" stop-opacity="${satin ? 0.22 : 0.1}"/>
      <stop offset="0.7" stop-color="#000" stop-opacity="0.02"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.34"/>
    </linearGradient>
    <linearGradient id="${id}-vert" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0.14"/>
      <stop offset="0.1" stop-color="#000" stop-opacity="0"/>
      <stop offset="0.9" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.16"/>
    </linearGradient>
    <filter id="${id}-soft" x="-20%" y="-5%" width="140%" height="110%"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="${id}-shadow" x="-30%" y="-10%" width="160%" height="130%"><feGaussianBlur stdDeviation="7"/></filter>
    <filter id="${id}-grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="3"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.16 0"/>
    </filter>
    ${spec.print !== "none" ? printPattern(`${id}-print`, spec.print, c) : ""}
    ${spec.embroidery ? embroideryPattern(`${id}-emb`, c) : ""}
  </defs>

  <!-- inside of the back, through the neckline -->
  <path d="${g.back}" fill="${shade(base, -0.45)}"/>
  <path d="${g.back}" fill="url(#${id}-vert)"/>

  <!-- body -->
  ${fill(g.torso, `${id}-torso`)}
  ${embBands}
  ${foldStrokes(g.folds, `${id}-torso`, spec.style === "anarkali" || spec.style === "tiered" ? 13 : spec.style === "kaftan" ? 15 : 18)}
  ${g.seams.map((d) => `<path d="${d}" fill="none" stroke="${c.deep}" stroke-opacity="0.45" stroke-width="2"/>`).join("")}
  <path d="${g.torso}" fill="url(#${id}-vert)"/>

  <!-- sleeves, casting a soft shadow on the body -->
  ${sleeves
    .map(
      (s, i) => `
    <g clip-path="url(#${id}-torso)"><path d="${s}" fill="#000" opacity="0.28" filter="url(#${id}-shadow)" transform="translate(${i ? -6 : 6} 8)"/></g>
    ${fill(s, `${id}-sl${i}`)}
    ${foldStrokes([i ? mirror("M88 110 Q80 220 74 320") : "M88 110 Q80 220 74 320"], `${id}-sl${i}`, 10)}
    ${cuffs[i] ? `<path d="${cuffs[i]}" fill="${spec.embroidery ? c.emb : c.dark}" opacity="${spec.embroidery ? 0.75 : 0.9}"/>` : ""}
    ${cuffs[i] && spec.style === "kaftan" ? `<path d="${cuffs[i]}" fill="${shade(base, lum(base) > 0.5 ? -0.1 : 0.1)}" opacity="0.6"/><path d="${cuffs[i]}" fill="url(#${id}-emb)"/>` : ""}
    <path d="${s}" fill="none" stroke="${c.deep}" stroke-opacity="0.35" stroke-width="1.4"/>`
    )
    .join("")}

  ${yoke}
  ${neckEmb}
  ${g.extras ? g.extras(c) : ""}
  ${collar}
  <path d="${g.torso}" fill="none" stroke="${c.deep}" stroke-opacity="0.38" stroke-width="1.6"/>
</svg>`;
}
