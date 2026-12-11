/**
 * "Into the bag" animation, played whenever something is added to the cart.
 *
 * A branded paper shopping bag pops up, a copy of the product photo arcs out of the page
 * and drops into it, the bag bounces with the weight, then flies to the header's Bag button,
 * which pulses. Plain DOM + Web Animations (transform/opacity only), so it stays smooth and
 * needs no changes where products are added: the photo is found next to whatever was clicked.
 */

let lastTarget: Element | null = null;
let lastAt = 0;
/** Where the pressed button was at the moment of the press (it may be gone once the item is added). */
let lastButton: DOMRect | null = null;

if (typeof window !== "undefined") {
  const remember = (e: Event) => {
    if (e.target instanceof Element) {
      lastTarget = e.target;
      lastAt = performance.now();
      const r = (e.target.closest("button, a, [role=button]") ?? e.target).getBoundingClientRect();
      lastButton = r.width > 0 && r.height > 0 ? r : null;
    }
  };
  window.addEventListener("pointerdown", remember, true);
  window.addEventListener("click", remember, true);
}

export type BagItem = {
  /** Photo to drop into the bag; found next to the clicked button when omitted. */
  image?: string;
  /** Where the photo starts; the found photo's own box when omitted. */
  from?: DOMRect;
};

export type AddToBagOptions = BagItem & {
  /** Several products at once (a whole look): they drop in one after another. */
  items?: BagItem[];
};

const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

function visibleRect(el: Element) {
  const r = el.getBoundingClientRect();
  const onScreen = r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  return r.width > 0 && r.height > 0 && onScreen ? r : null;
}

/** The biggest on-screen photo in the nearest ancestor of the clicked element that has one. */
function findPhoto(start: Element | null): { src: string; rect: DOMRect; fit: string } | null {
  let node: Element | null = start;
  for (let depth = 0; node && depth < 8; depth++, node = node.parentElement) {
    let best: { src: string; rect: DOMRect; fit: string; area: number } | null = null;
    node.querySelectorAll("img").forEach((img) => {
      const rect = visibleRect(img);
      const src = img.currentSrc || img.src;
      if (!rect || !src) return;
      const area = rect.width * rect.height;
      if (area < 2500 || (best && best.area >= area)) return;
      best = { src, rect, fit: getComputedStyle(img).objectFit || "cover", area };
    });
    if (best) return best;
  }
  return null;
}

function cartTarget(): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>("[data-cart-target]"));
  return all.find((el) => visibleRect(el)) ?? null;
}

/** The Bag button catches the bag: a bounce and a soft green ring spreading out. */
function pulse(el: HTMLElement | null, calm = false) {
  if (calm) {
    // Reduced motion: just the glow, no bounce.
    el?.animate(
      [{ boxShadow: "0 0 0 0 rgba(46, 125, 72, 0.55)" }, { boxShadow: "0 0 0 14px rgba(46, 125, 72, 0)" }],
      { duration: 700, easing: "ease-out" }
    );
    return;
  }
  el?.animate(
    [
      { transform: "scale(1)", boxShadow: "0 0 0 0 rgba(46, 125, 72, 0.55)" },
      { transform: "scale(1.22)", offset: 0.3 },
      { transform: "scale(0.92)", offset: 0.6 },
      { transform: "scale(1.04)", offset: 0.8 },
      { transform: "scale(1)", boxShadow: "0 0 0 14px rgba(46, 125, 72, 0)" },
    ],
    { duration: 700, easing: "ease-out" }
  );
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, style: Partial<CSSStyleDeclaration>, parent?: Element) {
  const node = document.createElement(tag);
  Object.assign(node.style, style);
  parent?.appendChild(node);
  return node;
}

/* ── The bag ─────────────────────────────────────────────────────────
 * A paper shopping bag (Lyrish green, or white on dark themes: see bagPalette) seen a little from the left and above, drawn in a 200×260 box:
 * front panel (x 20–150, y 70–250), the right gusset folding back to x 182, the open top
 * showing the inside, and twisted rope handles knotted through eyelets. It is split in two
 * layers so products can drop in between: the back (inside, far handle, shadow) and the
 * front (gusset, front panel, near handle, wordmark).
 */
const VB_W = 200;
const VB_H = 260;
const FRONT = { left: 20, right: 150, top: 70, bottom: 250 };
let bagSeq = 0;

/** Bag colours. Lyrish forest green with a cream wordmark over anything light (white panels,
 * product photos, ivory pages), so it never disappears into it; the white paper bag over dark. */
type BagPalette = {
  front: [string, string, string];
  hem: string;
  hemLine: string;
  gusL: [string, string];
  gusR: [string, string];
  inside: [string, string];
  backwall: [string, string];
  word: string;
  sub: string;
  rope: [string, string, string];
  eyelet: [string, string, string];
  grain: string;
};
const GREEN_BAG: BagPalette = {
  front: ["#2B6B3D", "#215A32", "#18452A"],
  hem: "#1C4D2A",
  hemLine: "rgba(255,255,255,0.22)",
  gusL: ["#173F26", "#133620"],
  gusR: ["#1B482B", "#153C23"],
  inside: ["#0F2A18", "#08190E"],
  backwall: ["#2E623C", "#1A3F26"],
  word: "#F5EEDC",
  sub: "#D2BD8A",
  rope: ["#D9C79B", "#B79E62", "#FFF6DD"],
  eyelet: ["#D2B26A", "#8E6F33", "#0F2A18"],
  grain: "0 0 0 0 0.05  0 0 0 0 0.12  0 0 0 0 0.07  0 0 0 0.14 0",
};
const WHITE_BAG: BagPalette = {
  front: ["#FFFFFF", "#F7F6F2", "#E6E3DC"],
  hem: "#F1EFEA",
  hemLine: "rgba(255,255,255,0.95)",
  gusL: ["#D9D5CC", "#CBC6BC"],
  gusR: ["#E4E0D8", "#D2CDC3"],
  inside: ["#A9A398", "#6E685F"],
  backwall: ["#E9E5DD", "#BDB7AC"],
  word: "#111111",
  sub: "#6A6A6A",
  rope: ["#141414", "#4A4A4A", "#8A8A8A"],
  eyelet: ["#C9C4BA", "#8F8A80", "#1A1A1A"],
  grain: "0 0 0 0 0.35  0 0 0 0 0.32  0 0 0 0 0.28  0 0 0 0.09 0",
};

const luminance = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * Picks the bag for whatever it will stand on: the green bag if anything light is under its
 * box (a white panel, a product photo, a light page), the white bag only when it's all dark.
 */
function bagPalette(box: { left: number; top: number; width: number; height: number }): BagPalette {
  const points = [
    [0.3, 0.45],
    [0.7, 0.45],
    [0.5, 0.75],
    [0.3, 0.95],
    [0.7, 0.95],
  ].map(([fx, fy]) => [box.left + box.width * fx, box.top + box.height * fy]);

  const lightAt = (x: number, y: number): boolean | null => {
    for (const node of document.elementsFromPoint(x, y)) {
      if (node instanceof HTMLImageElement || node instanceof HTMLVideoElement) return true; // photos are light
      const bg = getComputedStyle(node).backgroundColor.match(/[\d.]+/g)?.map(Number);
      if (bg && bg.length >= 3 && (bg[3] ?? 1) > 0.5) return luminance(bg[0], bg[1], bg[2]) > 150;
    }
    return null;
  };
  const verdicts = points.map(([x, y]) => lightAt(x, y));
  if (verdicts.some((v) => v === true)) return GREEN_BAG;
  if (verdicts.some((v) => v === false)) return WHITE_BAG;

  // Nothing solid under it (a gradient page or the 3D rail): go by the theme. Dark themes
  // have a light text colour (--c-ink, "r g b").
  const ink = getComputedStyle(document.documentElement).getPropertyValue("--c-ink").trim().split(/[\s,]+/).map(Number);
  const darkTheme = ink.length >= 3 && ink.every((v) => Number.isFinite(v)) && luminance(ink[0], ink[1], ink[2]) > 140;
  return darkTheme ? WHITE_BAG : GREEN_BAG;
}

function rope(d: string, p: BagPalette) {
  // Twisted cord: dark core, lighter twist marks, a soft highlight.
  return `
    <path d="${d}" stroke="${p.rope[0]}" stroke-width="4.2" stroke-linecap="round" fill="none"/>
    <path d="${d}" stroke="${p.rope[1]}" stroke-width="4.2" stroke-dasharray="1.6 2.6" stroke-linecap="butt" fill="none"/>
    <path d="${d}" stroke="${p.rope[2]}" stroke-width="0.9" stroke-dasharray="1 3.2" stroke-linecap="round" fill="none" transform="translate(-0.6 -0.6)" opacity="0.8"/>`;
}

function eyelet(x: number, y: number, p: BagPalette) {
  return `
    <circle cx="${x}" cy="${y}" r="3.4" fill="${p.eyelet[0]}"/>
    <circle cx="${x}" cy="${y}" r="3.4" fill="none" stroke="${p.eyelet[1]}" stroke-width="0.8"/>
    <circle cx="${x}" cy="${y}" r="1.9" fill="${p.eyelet[2]}"/>`;
}

function bagBackSvg(id: string, p: BagPalette) {
  return `<svg viewBox="0 0 ${VB_W} ${VB_H}" width="100%" height="100%" style="display:block;overflow:visible" aria-hidden="true">
    <defs>
      <radialGradient id="${id}-shadow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgba(0,0,0,0.38)"/>
        <stop offset="60%" stop-color="rgba(0,0,0,0.14)"/>
        <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
      </radialGradient>
      <linearGradient id="${id}-inside" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${p.inside[0]}"/>
        <stop offset="100%" stop-color="${p.inside[1]}"/>
      </linearGradient>
      <linearGradient id="${id}-backwall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${p.backwall[0]}"/>
        <stop offset="100%" stop-color="${p.backwall[1]}"/>
      </linearGradient>
    </defs>
    <!-- contact shadow on the ground -->
    <ellipse cx="104" cy="251" rx="98" ry="11" fill="url(#${id}-shadow)"/>
    <!-- open top: the inside of the bag -->
    <path d="M20 70 L52 58 L182 58 L150 70 Z" fill="url(#${id}-inside)"/>
    <!-- inner face of the back wall, catching light at its rim -->
    <path d="M52 58 L182 58 L180 66 L54 66 Z" fill="url(#${id}-backwall)"/>
    <!-- far handle, knotted through the back wall -->
    ${rope("M94 63 C92 14 150 12 154 63", p)}
    ${eyelet(94, 63, p)}${eyelet(154, 63, p)}
  </svg>`;
}

function bagFrontSvg(id: string, word: string, sub: string, p: BagPalette) {
  return `<svg viewBox="0 0 ${VB_W} ${VB_H}" width="100%" height="100%" style="display:block;overflow:visible" aria-hidden="true">
    <defs>
      <linearGradient id="${id}-front" x1="0" y1="0" x2="1" y2="0.25">
        <stop offset="0%" stop-color="${p.front[0]}"/>
        <stop offset="55%" stop-color="${p.front[1]}"/>
        <stop offset="100%" stop-color="${p.front[2]}"/>
      </linearGradient>
      <linearGradient id="${id}-fade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgba(0,0,0,0)"/>
        <stop offset="75%" stop-color="rgba(0,0,0,0)"/>
        <stop offset="100%" stop-color="rgba(60,50,40,0.12)"/>
      </linearGradient>
      <linearGradient id="${id}-gusL" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="${p.gusL[0]}"/>
        <stop offset="100%" stop-color="${p.gusL[1]}"/>
      </linearGradient>
      <linearGradient id="${id}-gusR" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="${p.gusR[0]}"/>
        <stop offset="100%" stop-color="${p.gusR[1]}"/>
      </linearGradient>
      <filter id="${id}-grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n"/>
        <feColorMatrix in="n" type="matrix" values="${p.grain}"/>
        <feComposite in2="SourceGraphic" operator="in"/>
      </filter>
    </defs>

    <!-- right gusset: two panels meeting at a centre crease that folds inwards at the top -->
    <path d="M150 70 L166 72 L166 244 L150 250 Z" fill="url(#${id}-gusL)"/>
    <path d="M166 72 L182 58 L182 238 L166 244 Z" fill="url(#${id}-gusR)"/>
    <path d="M166 72 L166 244" stroke="rgba(0,0,0,0.12)" stroke-width="0.8"/>
    <path d="M150 250 L166 236 L182 238" fill="none" stroke="rgba(0,0,0,0.10)" stroke-width="0.8"/>
    <path d="M150 70 L166 72 L182 58" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="0.8"/>

    <!-- front panel -->
    <path d="M${FRONT.left} ${FRONT.top} H${FRONT.right} V${FRONT.bottom} H${FRONT.left} Z" fill="url(#${id}-front)"/>
    <path d="M${FRONT.left} ${FRONT.top} H${FRONT.right} V${FRONT.bottom} H${FRONT.left} Z" fill="#FFFFFF" filter="url(#${id}-grain)"/>
    <path d="M${FRONT.left} ${FRONT.top} H${FRONT.right} V${FRONT.bottom} H${FRONT.left} Z" fill="url(#${id}-fade)"/>
    <!-- folded top hem -->
    <path d="M20 70 H150 V84 H20 Z" fill="${p.hem}"/>
    <path d="M20 84 H150" stroke="rgba(0,0,0,0.07)" stroke-width="0.9"/>
    <path d="M20 70.6 H150" stroke="${p.hemLine}" stroke-width="1.2"/>
    <!-- base fold -->
    <path d="M20 236 H150" stroke="rgba(0,0,0,0.05)" stroke-width="0.8"/>
    <!-- edges -->
    <path d="M${FRONT.left} ${FRONT.top} H${FRONT.right} V${FRONT.bottom} H${FRONT.left} Z" fill="none" stroke="rgba(0,0,0,0.10)" stroke-width="0.8"/>
    <path d="M150 70 V250" stroke="rgba(0,0,0,0.14)" stroke-width="0.9"/>

    <!-- wordmark -->
    <text x="85" y="166" text-anchor="middle" fill="${p.word}"
      style="font-family: var(--font-cormorant), 'Times New Roman', Georgia, serif; font-weight: 700; font-size: 25px; letter-spacing: 3px">${word}</text>
    <text x="85" y="182" text-anchor="middle" fill="${p.sub}"
      style="font-family: ui-sans-serif, system-ui, 'Segoe UI', sans-serif; font-weight: 600; font-size: 6.4px; letter-spacing: 2.6px">${sub}</text>

    <!-- near handle -->
    ${rope("M52 78 C50 20 118 18 120 78", p)}
    ${eyelet(52, 78, p)}${eyelet(120, 78, p)}
  </svg>`;
}

export function playAddToBag(opts: AddToBagOptions = {}) {
  if (typeof window === "undefined" || !document.body.animate) return;
  const target = cartTarget();
  // Reduced motion still gets the bag, just calmer: straight paths, no spin, no swoop.
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* What goes in */
  let items: BagItem[];
  let fit = "cover";
  if (opts.items?.length) {
    items = opts.items.slice(0, 6);
  } else {
    const recent = performance.now() - lastAt < 15000 ? lastTarget : null;
    const found = opts.image ? null : findPhoto(recent);
    if (found) fit = found.fit;
    items = [
      {
        image: opts.image ?? found?.src,
        from: opts.from ?? found?.rect ?? (recent ? visibleRect(recent) ?? undefined : undefined),
      },
    ];
  }
  const n = items.length;

  /* Layout: a small bag, the SVG box, and the front panel inside it in pixels */
  const W = Math.round(Math.min(124, Math.max(92, innerWidth * 0.1)));
  const H = Math.round((W * VB_H) / VB_W);
  const k = W / VB_W;
  const frontL = FRONT.left * k;
  const frontW = (FRONT.right - FRONT.left) * k;
  const mouth = FRONT.top * k; // top edge of the front panel
  // The bag stands just above the button that was pressed (below it if there's no room),
  // so the product drops into it right where the visitor is looking.
  const anchor = performance.now() - lastAt < 15000 && lastButton ? lastButton : null;
  const baseY = (FRONT.bottom / VB_H) * H; // where the bag's base sits in its box
  const handleRoom = H * 0.3;
  let left: number;
  let top: number;
  if (anchor) {
    left = anchor.left + anchor.width / 2 - (frontL + frontW / 2);
    top = anchor.top - 10 - baseY;
    if (top < 72 + handleRoom * 0.4) top = anchor.bottom + 10 - (FRONT.top / VB_H) * H * 0.4;
  } else {
    left = innerWidth / 2 - (frontL + frontW / 2);
    top = innerHeight * 0.55 - H / 2;
  }
  left = Math.round(Math.min(innerWidth - W - 8, Math.max(8, left)));
  top = Math.round(Math.min(innerHeight - H - 8, Math.max(8, top)));

  const overlay = el("div", { position: "fixed", inset: "0", zIndex: "9999", pointerEvents: "none", overflow: "hidden" });
  overlay.setAttribute("aria-hidden", "true");

  const group = el(
    "div",
    {
      position: "absolute",
      left: `${left}px`,
      top: `${top}px`,
      width: `${W}px`,
      height: `${H}px`,
      transformOrigin: `${((frontL + frontW / 2) / W) * 100}% 96%`,
      willChange: "transform",
    },
    overlay
  );

  const id = `lyb${++bagSeq}`;
  const palette = bagPalette({ left, top, width: W, height: H });
  const back = el("div", { position: "absolute", inset: "0" }, group);
  back.innerHTML = bagBackSvg(id, palette);

  /* The products: inside the front panel's width, fanned a little so several peek out */
  const products = items.map((item, i) => {
    const from = item.from ?? new DOMRect(innerWidth / 2 - 60, innerHeight / 2 - 80, 120, 160);
    const aspect = Math.min(1.6, Math.max(0.75, from.height / Math.max(1, from.width)));
    const pw = Math.round(frontW * (n > 1 ? 0.5 : 0.66));
    const ph = Math.round(pw * aspect);
    const spread = n > 1 ? (i / (n - 1) - 0.5) * frontW * 0.42 : 0;
    const pLeft = Math.round(frontL + (frontW - pw) / 2 + spread + 4 * k);
    const pTop = Math.round(mouth - ph * (0.3 + (i % 2) * 0.1)); // the top peeks out of the bag
    const node = el(
      "div",
      {
        position: "absolute",
        left: `${pLeft}px`,
        top: `${pTop}px`,
        width: `${pw}px`,
        height: `${ph}px`,
        borderRadius: "6px",
        overflow: "hidden",
        background: "#fff",
        boxShadow: "0 16px 32px -14px rgba(0,0,0,0.5)",
        transformOrigin: "0 0",
        opacity: "0",
      },
      group
    );
    if (item.image) {
      const img = el("img", { width: "100%", height: "100%", objectFit: fit, display: "block" }, node);
      img.src = item.image;
      img.alt = "";
    } else {
      node.style.background = "linear-gradient(135deg, #F3EBDD, #D9C7AC)";
    }
    return { node, from, pw, ph, pLeft, pTop, tilt: n > 1 ? (spread / frontW) * 16 : -3 };
  });

  const front = el("div", { position: "absolute", inset: "0" }, group);
  front.innerHTML = bagFrontSvg(id, "LYRISH", n > 1 ? `${n} PIECES ADDED` : "ADDED TO BAG", palette);

  document.body.appendChild(overlay);

  /* 1. The bag lands: drops in, settles on its base */
  const landing = calm
    ? group.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: EASE_OUT, fill: "backwards" })
    : group.animate(
        [
          { transform: "translateY(-24px) rotate(-5deg) scale(0.86)", opacity: 0 },
          { transform: "translateY(0) rotate(1.5deg) scale(1.02, 0.96)", opacity: 1, offset: 0.55 },
          { transform: "translateY(-6px) rotate(-0.8deg) scale(0.99, 1.02)", offset: 0.78 },
          { transform: "translateY(0) rotate(0deg) scale(1)", opacity: 1 },
        ],
        { duration: 560, easing: EASE_OUT, fill: "backwards" }
      );
  void landing;

  /* 2. Each product arcs over and drops in, one after another */
  const drops = products.map((p, i) => {
    const sx = p.from.left - (left + p.pLeft);
    const sy = p.from.top - (top + p.pTop);
    const s0 = p.from.width / p.pw;
    const lift = Math.max(H * 0.6, p.ph * 1.05);
    const end = `translate(0px, 0px) scale(1) rotate(${p.tilt}deg)`;
    const frames: Keyframe[] = calm
      ? [
          { transform: `translate(${sx}px, ${sy}px) scale(${s0})`, opacity: 1 },
          { transform: end, opacity: 1 },
        ]
      : [
          { transform: `translate(${sx}px, ${sy}px) scale(${s0}) rotate(0deg)`, opacity: 1 },
          { transform: `translate(${sx * 0.35}px, ${-lift - 30}px) scale(1.05) rotate(${-7 + i * 3}deg)`, opacity: 1, offset: 0.5 },
          { transform: `translate(0px, ${-lift * 0.5}px) scale(1) rotate(${4 - i * 2}deg)`, opacity: 1, offset: 0.74, easing: "cubic-bezier(0.55, 0, 0.9, 0.45)" },
          { transform: end, opacity: 1 },
        ];
    return p.node.animate(frames, {
      duration: calm ? 520 : 980,
      delay: (calm ? 180 : 380) + i * (calm ? 120 : 210),
      easing: calm ? EASE_OUT : "cubic-bezier(0.3, 0.6, 0.35, 1)",
      fill: "forwards",
    });
  });

  const finish = () => overlay.remove();
  Promise.all(drops.map((a) => a.finished))
    .then(() => {
      /* 3. The bag takes the weight: sinks on its base, rocks, settles */
      if (calm) return;
      return group.animate(
        [
          { transform: "scale(1, 1) rotate(0deg)" },
          { transform: `scale(1.05, ${n > 1 ? 0.9 : 0.93}) rotate(0deg)`, offset: 0.25 },
          { transform: "scale(0.98, 1.03) rotate(-2.2deg)", offset: 0.55 },
          { transform: "scale(1, 1) rotate(1deg)", offset: 0.8 },
          { transform: "scale(1, 1) rotate(0deg)" },
        ],
        { duration: 560, easing: "ease-out" }
      ).finished;
    })
    .then(() => {
      /* 4. Lifted by its handles off to the Bag button (calmly: a straight glide, no swing) */
      const t = target ? visibleRect(target) : null;
      // The bag hangs from its handles (transform origin), and that point travels to the button.
      group.style.transformOrigin = "50% 20%";
      const ox = left + W / 2;
      const oy = top + H * 0.2;
      const dx = t ? t.left + t.width / 2 - ox : 0;
      const dy = t ? t.top + t.height / 2 - oy : -innerHeight * 0.45;
      const end = t ? Math.max(0.14, (t.height * 1.15) / H) : 0.4; // about the button's height on arrival

      if (calm) {
        // Reduced motion (e.g. Windows "Animation effects" off): still goes to the Bag button,
        // but in a straight line, with no swinging, spinning or bouncing.
        return group.animate(
          [
            { transform: "translate(0px, 0px) scale(1)", opacity: 1 },
            { transform: `translate(${dx}px, ${dy}px) scale(${end.toFixed(3)})`, opacity: 1, offset: 0.85 },
            { transform: `translate(${dx}px, ${dy}px) scale(${(end * 0.5).toFixed(3)})`, opacity: 0 },
          ],
          { duration: 900, delay: 300, easing: "ease-in-out", fill: "forwards" }
        ).finished;
      }

      // A smooth arc that rises above both ends (a quadratic curve), sampled into keyframes.
      const lift = -18;
      const cx = dx * 0.3;
      const cyCtl = Math.min(dy, 0) - Math.min(160, innerHeight * 0.18);
      const ease = (s: number) => (s < 0.5 ? 4 * s * s * s : 1 - Math.pow(-2 * s + 2, 3) / 2);
      const frames: Keyframe[] = [
        { transform: "translate(0px, 0px) scale(1) rotate(0deg)", opacity: 1, offset: 0 },
        { transform: `translate(0px, ${lift}px) scale(1.04) rotate(4deg)`, opacity: 1, offset: 0.14 },
      ];
      const STEPS = 12;
      for (let i = 1; i <= STEPS; i++) {
        const s = ease(i / STEPS);
        const u = 1 - s;
        const x = 2 * u * s * cx + s * s * dx;
        const y = u * u * lift + 2 * u * s * cyCtl + s * s * dy;
        const scale = 1.04 + (end - 1.04) * s;
        const swing = -10 * Math.sin(s * Math.PI) * (1 - s * 0.4); // sways as it's carried
        frames.push({
          transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(3)}) rotate(${swing.toFixed(2)}deg)`,
          opacity: 1,
          offset: 0.14 + 0.72 * (i / STEPS),
        });
      }
      // Drops into the button.
      frames.push({ transform: `translate(${dx}px, ${dy + 6}px) scale(${(end * 0.35).toFixed(3)}) rotate(0deg)`, opacity: 0, offset: 1 });
      return group.animate(frames, { duration: 1300, delay: 120, easing: "linear", fill: "forwards" }).finished;
    })
    .then(() => {
      pulse(target, calm);
      finish();
    })
    .catch(finish);

  // Never leave it behind (tab hidden mid-animation, etc.).
  setTimeout(finish, 6500);
}
