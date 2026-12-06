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

function pulse(el: HTMLElement | null) {
  el?.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.22)", offset: 0.35 },
      { transform: "scale(0.94)", offset: 0.7 },
      { transform: "scale(1)" },
    ],
    { duration: 520, easing: "ease-out" }
  );
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, style: Partial<CSSStyleDeclaration>, parent?: Element) {
  const node = document.createElement(tag);
  Object.assign(node.style, style);
  parent?.appendChild(node);
  return node;
}

/* ── The bag ─────────────────────────────────────────────────────────
 * A white paper shopping bag seen a little from the left and above, drawn in a 200×260 box:
 * front panel (x 20–150, y 70–250), the right gusset folding back to x 182, the open top
 * showing the inside, and twisted rope handles knotted through eyelets. It is split in two
 * layers so products can drop in between: the back (inside, far handle, shadow) and the
 * front (gusset, front panel, near handle, wordmark).
 */
const VB_W = 200;
const VB_H = 260;
const FRONT = { left: 20, right: 150, top: 70, bottom: 250 };
let bagSeq = 0;

function rope(d: string) {
  // Twisted cord: dark core, lighter twist marks, a soft highlight.
  return `
    <path d="${d}" stroke="#141414" stroke-width="4.2" stroke-linecap="round" fill="none"/>
    <path d="${d}" stroke="#4A4A4A" stroke-width="4.2" stroke-dasharray="1.6 2.6" stroke-linecap="butt" fill="none"/>
    <path d="${d}" stroke="#8A8A8A" stroke-width="0.9" stroke-dasharray="1 3.2" stroke-linecap="round" fill="none" transform="translate(-0.6 -0.6)" opacity="0.8"/>`;
}

function eyelet(x: number, y: number) {
  return `
    <circle cx="${x}" cy="${y}" r="3.4" fill="#C9C4BA"/>
    <circle cx="${x}" cy="${y}" r="3.4" fill="none" stroke="#8F8A80" stroke-width="0.8"/>
    <circle cx="${x}" cy="${y}" r="1.9" fill="#1A1A1A"/>`;
}

function bagBackSvg(id: string) {
  return `<svg viewBox="0 0 ${VB_W} ${VB_H}" width="100%" height="100%" style="display:block;overflow:visible" aria-hidden="true">
    <defs>
      <radialGradient id="${id}-shadow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgba(0,0,0,0.38)"/>
        <stop offset="60%" stop-color="rgba(0,0,0,0.14)"/>
        <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
      </radialGradient>
      <linearGradient id="${id}-inside" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#A9A398"/>
        <stop offset="100%" stop-color="#6E685F"/>
      </linearGradient>
      <linearGradient id="${id}-backwall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#E9E5DD"/>
        <stop offset="100%" stop-color="#BDB7AC"/>
      </linearGradient>
    </defs>
    <!-- contact shadow on the ground -->
    <ellipse cx="104" cy="251" rx="98" ry="11" fill="url(#${id}-shadow)"/>
    <!-- open top: the inside of the bag -->
    <path d="M20 70 L52 58 L182 58 L150 70 Z" fill="url(#${id}-inside)"/>
    <!-- inner face of the back wall, catching light at its rim -->
    <path d="M52 58 L182 58 L180 66 L54 66 Z" fill="url(#${id}-backwall)"/>
    <!-- far handle, knotted through the back wall -->
    ${rope("M94 63 C92 14 150 12 154 63")}
    ${eyelet(94, 63)}${eyelet(154, 63)}
  </svg>`;
}

function bagFrontSvg(id: string, word: string, sub: string) {
  return `<svg viewBox="0 0 ${VB_W} ${VB_H}" width="100%" height="100%" style="display:block;overflow:visible" aria-hidden="true">
    <defs>
      <linearGradient id="${id}-front" x1="0" y1="0" x2="1" y2="0.25">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="55%" stop-color="#F7F6F2"/>
        <stop offset="100%" stop-color="#E6E3DC"/>
      </linearGradient>
      <linearGradient id="${id}-fade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgba(0,0,0,0)"/>
        <stop offset="75%" stop-color="rgba(0,0,0,0)"/>
        <stop offset="100%" stop-color="rgba(60,50,40,0.12)"/>
      </linearGradient>
      <linearGradient id="${id}-gusL" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#D9D5CC"/>
        <stop offset="100%" stop-color="#CBC6BC"/>
      </linearGradient>
      <linearGradient id="${id}-gusR" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#E4E0D8"/>
        <stop offset="100%" stop-color="#D2CDC3"/>
      </linearGradient>
      <filter id="${id}-grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n"/>
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.32  0 0 0 0 0.28  0 0 0 0.09 0"/>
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
    <path d="M20 70 H150 V84 H20 Z" fill="#F1EFEA"/>
    <path d="M20 84 H150" stroke="rgba(0,0,0,0.07)" stroke-width="0.9"/>
    <path d="M20 70.6 H150" stroke="rgba(255,255,255,0.95)" stroke-width="1.2"/>
    <!-- base fold -->
    <path d="M20 236 H150" stroke="rgba(0,0,0,0.05)" stroke-width="0.8"/>
    <!-- edges -->
    <path d="M${FRONT.left} ${FRONT.top} H${FRONT.right} V${FRONT.bottom} H${FRONT.left} Z" fill="none" stroke="rgba(0,0,0,0.10)" stroke-width="0.8"/>
    <path d="M150 70 V250" stroke="rgba(0,0,0,0.14)" stroke-width="0.9"/>

    <!-- wordmark -->
    <text x="85" y="166" text-anchor="middle" fill="#111111"
      style="font-family: var(--font-cormorant), 'Times New Roman', Georgia, serif; font-weight: 700; font-size: 25px; letter-spacing: 3px">${word}</text>
    <text x="85" y="182" text-anchor="middle" fill="#6A6A6A"
      style="font-family: ui-sans-serif, system-ui, 'Segoe UI', sans-serif; font-weight: 600; font-size: 6.4px; letter-spacing: 2.6px">${sub}</text>

    <!-- near handle -->
    ${rope("M52 78 C50 20 118 18 120 78")}
    ${eyelet(52, 78)}${eyelet(120, 78)}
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
  const back = el("div", { position: "absolute", inset: "0" }, group);
  back.innerHTML = bagBackSvg(id);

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
  front.innerHTML = bagFrontSvg(id, "LYRISH", n > 1 ? `${n} PIECES ADDED` : "ADDED TO BAG");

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
      /* 4. Lifted by its handles off to the Bag button (or, calmly, just fade where it is) */
      if (calm) {
        return group.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, delay: 420, fill: "forwards" }).finished;
      }
      const t = target ? visibleRect(target) : null;
      const cx = left + frontL + frontW / 2;
      const cy = top + H / 2;
      const dx = t ? t.left + t.width / 2 - cx : 0;
      const dy = t ? t.top + t.height / 2 - cy : -innerHeight * 0.4;
      const end = t ? Math.max(0.1, (t.height / H) * 0.9) : 0.4;
      group.style.transformOrigin = "50% 20%"; // swings from the handles
      return group.animate(
        [
          { transform: "translate(0, 0) scale(1) rotate(0deg)", opacity: 1 },
          { transform: "translate(0, -14px) scale(1) rotate(3deg)", opacity: 1, offset: 0.18 },
          { transform: `translate(${dx * 0.35}px, ${Math.min(dy * 0.35, 0) - 60}px) scale(0.75) rotate(-8deg)`, opacity: 1, offset: 0.45 },
          { transform: `translate(${dx}px, ${dy}px) scale(${end}) rotate(0deg)`, opacity: 0.2 },
        ],
        { duration: 820, delay: 160, easing: "cubic-bezier(0.5, 0.05, 0.4, 1)", fill: "forwards" }
      ).finished;
    })
    .then(() => {
      pulse(target);
      finish();
    })
    .catch(finish);

  // Never leave it behind (tab hidden mid-animation, etc.).
  setTimeout(finish, 6500);
}
