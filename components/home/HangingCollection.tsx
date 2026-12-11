"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import type { Product } from "@/lib/types";
import { type KurtiVariant } from "@/components/home/hanging/kurtiData";
import RailGarment, {
  STAGE_BG,
  formatPrice,
  type RailItem,
} from "@/components/home/hanging/RailGarment";
import GarmentDetail from "@/components/home/hanging/GarmentDetail";
import RailSelection from "@/components/home/hanging/RailSelection";
import Rope, { ropeSag, ropeY } from "@/components/home/hanging/Rope";
import { dressSpecFor, dressSvg } from "@/components/home/hanging/dressArt";
import { KURTI_PALETTES } from "@/components/home/hanging/kurtiData";
import type { RailScene, SceneItem } from "@/components/home/hanging/railScene";
import { whenIntroDone } from "@/lib/intro";
import { startWorkers, warmPhotos } from "@/components/home/hanging/railPrep";


type Props = {
  /** The products to hang (only real products: no showcase pieces). */
  products?: Product[];
  loading?: boolean;
  /** Top-of-page banner: fills the first screen and uses the page's h1. */
  hero?: boolean;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
};

const VARIANT_CYCLE: KurtiVariant[] = [
  "ivory",
  "rose",
  "sage",
  "maroon",
  "beige",
  "black",
  "champagne",
  "chocolate",
];
const DROPS = [6, 18, 2, 14, 8, 20, 4, 12];
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/** Where the hook sits, as a fraction of garment width (from the 200-unit artwork). */
const HOOK_Y = 0.03;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Same-origin copy of a photo, so the 3D scene can read its pixels. Next's image service keeps
 * a ready copy of each one (fast), never enlarges, and keeps a PNG's transparency; quality 90
 * so colours and embroidery stay true. (Lossless PNG would be ~1.7 MB a photo: too heavy.)
 */
const sceneImageUrl = (src: string) =>
  src.startsWith("/") && !src.startsWith("//") && !src.startsWith("/media/")
    ? src
    : `/_next/image?url=${encodeURIComponent(src)}&w=1200&q=90`;

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

const pad = (n: number) => String(n).padStart(2, "0");

const TURN_VIEWS = new Set(["back", "left", "right"]);
type TurnView = "back" | "left" | "right";
const isTurnView = (v: unknown): v is TurnView => typeof v === "string" && TURN_VIEWS.has(v);

/**
 * A piece's back photo (the first photo is always its front). Side photos are not used by
 * the rail: a side shot rarely lines up with the front one (the sleeves fall differently),
 * so blending it in made the sides untidy. The sides come from the front photo's edges.
 */
function viewsOf(item: RailItem) {
  const i = item.imageViews?.findIndex((v, k) => k > 0 && v === "back") ?? -1;
  return i > 0 ? { back: sceneImageUrl(item.images[i]) } : {};
}

function productsToItems(products: Product[]): RailItem[] {
  return products.map((p, i) => ({
    id: p._id,
    name: p.name,
    price: p.price,
    mrp: p.mrp,
    images: (p.images ?? []).filter((img) => img.url).map((img) => img.url),
    imageViews: (p.images ?? []).filter((img) => img.url).map((img) => img.view),
    variant: VARIANT_CYCLE[i % VARIANT_CYCLE.length],
    drop: DROPS[i % DROPS.length],
    href: `/product/${p._id}`,
    product: p,
  }));
}

function metricsFor(width: number, height: number, hero: boolean) {
  let itemW = width < 640 ? 150 : width < 1024 ? 185 : 210;
  // Never shrink below this, even on short screens: the garments are the point.
  const minW = width < 640 ? 132 : width < 1024 ? 160 : 175;
  const activeScale = width < 640 ? 1.24 : 1.3;
  const sag = ropeSag(width);
  if (hero && height > 0) {
    // Room left for the rail once the header, title and controls are on screen.
    const chrome = width < 640 ? 360 : 320;
    const stageRoom = height - chrome - sag;
    itemW = Math.round(clamp((stageRoom - 56) / ((530 / 200) * activeScale), minW, itemW));
  }
  const gap = width < 640 ? 2 : 6;
  return {
    itemW,
    step: itemW + gap,
    spread: itemW * 0.32,
    activeScale,
    itemH: (itemW * 530) / 200,
    railTop: 28,
    sag,
  };
}

export default function HangingCollection({
  products = [],
  loading = false,
  eyebrow = "New collection",
  title = "Elegance in Every Thread.",
  subtitle = "Drag the rail, pick a piece, take a closer look.",
  ctaLabel = "Shop the collection",
  ctaHref = "/shop",
  hero = false,
}: Props) {
  const items = useMemo<RailItem[]>(() => productsToItems(products), [products]);
  const count = items.length;

  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [entered, setEntered] = useState(false);
  const [width, setWidth] = useState(1200);
  const [height, setHeight] = useState(0);
  const [active, setActive] = useState(0);
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [tilt, setTilt] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const [detail, setDetail] = useState<number | null>(null);

  // 3D rail (WebGL); the flat DOM rail is the fallback.
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<RailScene | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [sceneStep, setSceneStep] = useState(0);
  const [fallbackDue, setFallbackDue] = useState(false);
  const [sceneMounted, setSceneMounted] = useState(false);
  /** Piece taken off the 3D rail into the spotlight, with its product panel. */
  const [selected, setSelected] = useState<number | null>(null);
  // Which of the selected piece's photos hangs on the rail (0 = its first photo).
  const [railPhoto, setRailPhoto] = useState<{ index: number; photo: number } | null>(null);
  const shownPhoto = selected !== null && railPhoto?.index === selected ? railPhoto.photo : 0;
  const swapped = useRef<Set<number>>(new Set());
  /** What the 3D rail last hung, so the same line-up isn't built twice. */
  const hungKey = useRef<{ scene: RailScene | null; key: string }>({ scene: null, key: "" });

  const m = metricsFor(width, height, hero);
  const use3d = sceneReady && !sceneFailed;
  const step = use3d && sceneStep > 0 ? sceneStep : m.step;
  const showDom = !use3d && (sceneFailed || fallbackDue);
  const Title = hero ? "h1" : "h2";

  // Start in the middle of the rail whenever the line-up changes.
  useEffect(() => {
    setActive(Math.max(0, Math.floor((count - 1) / 2)));
  }, [count]);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!hero) return;
    const update = () => setHeight(window.innerHeight);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [hero]);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  /* ── Moving the rail ─────────────────────────────────────────────── */

  const tiltTimer = useRef<number | undefined>(undefined);
  const nudge = useCallback((dir: number) => {
    // Garments trail behind the rail's movement, then settle.
    setTilt(-dir * 3.2);
    window.clearTimeout(tiltTimer.current);
    tiltTimer.current = window.setTimeout(() => setTilt(0), 260);
  }, []);

  const goTo = useCallback(
    (index: number) => {
      const next = clamp(index, 0, count - 1);
      setActive((prev) => {
        if (next !== prev) nudge(Math.sign(next - prev));
        return next;
      });
    },
    [count, nudge]
  );

  // Live values for the window-level pointer handlers.
  const live = useRef({ active, step, count });
  live.current = { active, step, count };

  const pointer = useRef<{
    startX: number;
    startY: number;
    lastX: number;
    lastT: number;
    vel: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);

  const onPointerMove = useCallback((e: PointerEvent) => {
    const p = pointer.current;
    if (!p) return;
    const dx = e.clientX - p.startX;
    if (!p.moved) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - p.startY)) return;
      p.moved = true;
      setDragging(true);
    }
    const now = performance.now();
    const dt = Math.max(1, now - p.lastT);
    p.vel = p.vel * 0.6 + ((e.clientX - p.lastX) / dt) * 0.4;
    p.lastX = e.clientX;
    p.lastT = now;

    const { active: a, step, count: n } = live.current;
    // Rubber-band past either end.
    let v = a - dx / step;
    if (v < 0) v *= 0.35;
    if (v > n - 1) v = n - 1 + (v - (n - 1)) * 0.35;
    setDrag((a - v) * step);
    setTilt(clamp(p.vel * 5, -6, 6));
  }, []);

  const endPointer = useCallback(
    (e: PointerEvent) => {
      const p = pointer.current;
      pointer.current = null;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endPointer);
      window.removeEventListener("pointercancel", endPointer);
      if (!p?.moved) return;

      suppressClick.current = true;
      const { active: a, step, count: n } = live.current;
      const dx = e.clientX - p.startX;
      const momentum = e.type === "pointercancel" ? 0 : p.vel * 220;
      const target = clamp(Math.round(a - (dx + momentum) / step), 0, n - 1);
      setActive(target);
      setDrag(0);
      setDragging(false);
      setTilt(0);
    },
    [onPointerMove]
  );

  // Dragging the spotlit piece turns it round, to see its sides and back. A hint says so for a
  // few seconds after a piece is picked.
  const [spinHint, setSpinHint] = useState(false);
  useEffect(() => {
    setSpinHint(selected !== null);
    if (selected === null) return;
    const t = window.setTimeout(() => setSpinHint(false), 3500);
    return () => window.clearTimeout(t);
  }, [selected]);
  const spinFrom = useRef<{ x: number; startX: number } | null>(null);
  const onSpinMove = useCallback((e: PointerEvent) => {
    const s = spinFrom.current;
    if (!s) return;
    if (Math.abs(e.clientX - s.startX) > 6) {
      suppressClick.current = true;
      setSpinHint(false);
    }
    sceneRef.current?.spin((e.clientX - s.x) * 0.012);
    s.x = e.clientX;
  }, []);
  const endSpin = useCallback(() => {
    spinFrom.current = null;
    window.removeEventListener("pointermove", onSpinMove);
    window.removeEventListener("pointerup", endSpin);
    window.removeEventListener("pointercancel", endSpin);
  }, [onSpinMove]);
  useEffect(() => endSpin, [endSpin]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (selected !== null) {
      if (!use3d || sceneRef.current?.pick(e.clientX, e.clientY) !== selected) return;
      suppressClick.current = false;
      spinFrom.current = { x: e.clientX, startX: e.clientX };
      window.addEventListener("pointermove", onSpinMove);
      window.addEventListener("pointerup", endSpin);
      window.addEventListener("pointercancel", endSpin);
      return;
    }
    suppressClick.current = false;
    pointer.current = {
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastT: performance.now(),
      vel: 0,
      moved: false,
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", endPointer);
    window.addEventListener("pointercancel", endPointer);
  };

  useEffect(
    () => () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endPointer);
      window.removeEventListener("pointercancel", endPointer);
      window.clearTimeout(tiltTimer.current);
    },
    [onPointerMove, endPointer]
  );

  // Horizontal trackpad / shift+wheel scrolling.
  const wheel = useRef({ acc: 0, lock: 0 });
  const onWheel = (e: React.WheelEvent) => {
    const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (!dx || selected !== null) return;
    const now = performance.now();
    wheel.current.acc += dx;
    if (now > wheel.current.lock && Math.abs(wheel.current.acc) > 40) {
      goTo(active + Math.sign(wheel.current.acc));
      wheel.current = { acc: 0, lock: now + 260 };
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (selected !== null) return; // the panel handles keys while open
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goTo(active - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goTo(active + 1);
    }
  };

  const onStageClick = (e: React.MouseEvent) => {
    if (!use3d) return;
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    const index = sceneRef.current?.pick(e.clientX, e.clientY) ?? null;
    if (selected !== null) {
      // Clicking beside the spotlit piece puts it back.
      if (index === null) setSelected(null);
      return;
    }
    if (index !== null) onGarmentClick(index);
  };

  const selectPiece = useCallback(
    (index: number) => {
      const next = clamp(index, 0, count - 1);
      setActive(next);
      setSelected(next);
    },
    [count]
  );
  const closeSelection = useCallback(() => setSelected(null), []);
  const onSheetResize = useCallback((px: number) => sceneRef.current?.setSheet(px), []);

  // On phones the panel is a bottom sheet: bring the rail up under the header first.
  const wasSelected = useRef(false);
  useEffect(() => {
    const opening = selected !== null && !wasSelected.current;
    wasSelected.current = selected !== null;
    if (!opening || window.innerWidth >= 768) return;
    const stage = stageRef.current;
    if (!stage) return;
    const headerH = document.querySelector("header")?.getBoundingClientRect().height ?? 64;
    window.scrollBy({ top: stage.getBoundingClientRect().top - headerH - 8, behavior: "smooth" });
  }, [selected]);

  const onGarmentClick = (index: number) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (use3d) selectPiece(index);
    else if (index === active) setDetail(index);
    else goTo(index);
  };

  const openDetailFromOverlay = useCallback(
    (index: number) => {
      setDetail(index);
      setActive(index);
    },
    []
  );
  const closeDetail = useCallback(() => setDetail(null), []);

  /* ── Layout ──────────────────────────────────────────────────────── */

  const virtual = active - drag / step;
  const domStageH = m.railTop + m.sag + m.itemH * m.activeScale + 28;
  // The 3D rail scales to whatever room it has, so as a banner it fills the first screen.
  const stageH =
    hero && height > 0 && !sceneFailed
      ? Math.round(clamp(height - (width < 640 ? 330 : 300), 380, domStageH))
      : domStageH;

  /* ── 3D scene ────────────────────────────────────────────────────── */

  // Cut the photos out in a background worker as soon as the products arrive, while the intro
  // is still playing (it doesn't touch the main thread, so the intro stays smooth). When the
  // intro ends, the rail picks them up ready-made instead of making the visitor wait.
  useEffect(() => {
    if (!count || !hasWebGL()) return;
    // The middle pieces first (they hang in view first, and the rail shows as soon as one is
    // up), the back photos last (they are only needed when a piece is turned round).
    const centre = Math.max(0, Math.floor((count - 1) / 2));
    const byDistance = items
      .map((item, i) => ({ item, d: Math.abs(i - centre) }))
      .sort((a, b) => a.d - b.d)
      .map((e) => e.item);
    const urls = [
      ...byDistance.flatMap((item) => (item.images[0] ? [sceneImageUrl(item.images[0])] : [])),
      ...byDistance.flatMap((item) => {
        const back = viewsOf(item).back;
        return back ? [back] : [];
      }),
    ];
    if (urls.length) warmPhotos(urls);
  }, [items, count]);

  // The workers load while the product list is still on its way, so they are ready for it.
  useEffect(() => {
    if (hasWebGL()) startWorkers();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !hasWebGL()) {
      setSceneFailed(true);
      return;
    }
    let cancelled = false;
    let due = 0;
    // Build the 3D rail only once the intro is over: it is heavy, and the intro must stay smooth.
    whenIntroDone()
      .then(() => {
        if (cancelled) throw new Error("cancelled");
        // The flat rail is only for when 3D can't run at all. Showing it while 3D is merely slow
        // flashed the flat photos first and then swapped them for the 3D ones.
        due = window.setTimeout(() => setFallbackDue(true), 10000);
        return import("@/components/home/hanging/railScene");
      })
      .then(({ createRailScene }) => {
        if (cancelled) return;
        sceneRef.current = createRailScene({
          canvas,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onHover: setHovered,
          onLayout: setSceneStep,
          onReady: () => setSceneReady(true),
        });
        setSceneMounted(true);
      })
      .catch(() => {
        if (!cancelled) setSceneFailed(true);
      });
    return () => {
      cancelled = true;
      window.clearTimeout(due);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !count) return;
    // Each piece hangs as its main photo, the one uploaded in the admin. A product with no
    // photo yet is drawn instead, in its style, colour and print.
    const sceneItems: SceneItem[] = items.map((item, i) =>
      item.images[0]
        ? {
            id: item.id,
            image: sceneImageUrl(item.images[0]),
            views: viewsOf(item),
            label: item.price !== undefined ? formatPrice(item.price) : "New",
          }
        : {
            id: item.id,
            svg: dressSvg(
              dressSpecFor(
                {
                  name: item.name,
                  colors: item.product?.colors?.length
                    ? item.product.colors
                    : item.product
                      ? undefined
                      : [{ hex: KURTI_PALETTES[item.variant].base }],
                },
                i
              )
            ),
            label: item.price !== undefined ? formatPrice(item.price) : "New",
          }
    );
    const key = JSON.stringify(sceneItems.map((s) => [s.id, s.image ?? "", s.label, s.views?.back ?? ""]));
    if (hungKey.current.scene === scene && hungKey.current.key === key) return;
    hungKey.current = { scene, key };
    scene.setItems(sceneItems);
  }, [items, count, sceneMounted]);

  useEffect(() => {
    sceneRef.current?.setSize(width, stageH);
  }, [width, stageH, sceneMounted]);

  useEffect(() => {
    sceneRef.current?.setTarget(virtual, dragging);
  }, [virtual, dragging, sceneMounted]);

  useEffect(() => {
    sceneRef.current?.setSelected(use3d ? selected : null);
  }, [selected, use3d, sceneMounted]);

  // Tapping one of the photos in the panel: the back photo turns the piece round; an old side
  // photo just leaves it facing front; any other photo hangs in place of the main one.
  // Leaving puts the main one back.
  useEffect(() => {
    swapped.current.clear();
  }, [items]);
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const item = selected !== null ? items[selected] : undefined;
    const src = item?.images[shownPhoto];
    const view = item?.imageViews?.[shownPhoto];
    const turn = shownPhoto > 0 && isTurnView(view);
    for (const i of Array.from(swapped.current)) {
      if (i === selected && shownPhoto > 0 && !turn) continue;
      scene.setImage(i, undefined);
      swapped.current.delete(i);
    }
    if (selected === null) return;
    scene.turnTo(selected, turn && view === "back" ? "back" : "front");
    if (shownPhoto > 0 && src && !turn) {
      scene.setImage(selected, sceneImageUrl(src));
      swapped.current.add(selected);
    }
  }, [selected, shownPhoto, items, sceneMounted]);

  useEffect(() => {
    setSelected(null);
  }, [items]);

  useEffect(() => {
    if (entered) sceneRef.current?.enter();
  }, [entered, sceneMounted, sceneReady]);

  // Only animate while the rail is on screen.
  useEffect(() => {
    const node = stageRef.current;
    if (!node || !sceneMounted) return;
    const observer = new IntersectionObserver(([entry]) =>
      sceneRef.current?.setRunning(entry.isIntersecting)
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [sceneMounted]);
  const focusIndex = hovered ?? active;
  const focusItem = items[focusIndex];
  const progress = count > 1 ? clamp(virtual / (count - 1), 0, 1) : 0;

  return (
    <section
      ref={sectionRef}
      id="hanging-collection"
      aria-labelledby="hanging-collection-title"
      className={`relative isolate overflow-hidden ${
        hero
          ? "flex min-h-[calc(100svh-4rem)] flex-col justify-between border-b border-line md:min-h-[calc(100svh-5rem)]"
          : "border-y border-line"
      }`}
      style={{
        background: `var(--stage-bg, linear-gradient(180deg, rgb(var(--c-stage-top)) 0%, ${STAGE_BG} 38%, ${STAGE_BG} 100%))`,
      }}
    >
      <header
        className={`relative mx-auto max-w-2xl px-5 text-center transition-all duration-700 ease-out ${
          hero ? "pt-6 sm:pt-8" : "pt-12 sm:pt-16"
        } ${
          entered ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"
        }`}
      >
        <p className="eyebrow text-eyebrow">{eyebrow}</p>
        <Title
          id="hanging-collection-title"
          className={`mt-3 font-display font-medium leading-[1.12] tracking-tight text-ink ${
            hero ? "text-[1.9rem] sm:text-4xl lg:text-[2.75rem]" : "text-[2.15rem] sm:text-5xl lg:text-[3.4rem]"
          }`}
        >
          {title}
        </Title>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-titanium-muted sm:text-[15px]">
          {subtitle}
        </p>
      </header>

      {/* Stage */}
      <div
        ref={stageRef}
        role="region"
        aria-roledescription="carousel"
        aria-label="Hanging collection"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onWheel={onWheel}
        onKeyDown={onKeyDown}
        onDragStart={(e) => e.preventDefault()}
        onClick={onStageClick}
        className={`relative mt-6 select-none outline-none [touch-action:pan-y] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold/30 sm:mt-8 ${
          dragging ? "cursor-grabbing" : "cursor-grab"
        }`}
        style={{ height: stageH }}
      >
        <canvas
          ref={canvasRef}
          aria-hidden
          className="absolute inset-0 h-full w-full transition-opacity duration-700"
          style={{ opacity: use3d ? 1 : 0 }}
        />

        {/* Until the first piece is hung: the empty rope, waiting (not a loading message). The
            3D rail fades in over it, and the pieces drop onto it one by one. */}
        {!use3d && !showDom && (loading || count > 0) && (
          <div className="pointer-events-none absolute inset-0 animate-pulse opacity-60">
            {/* Placed about where the 3D rope hangs, so the hand-over is smooth. */}
            <Rope width={width} top={Math.round(stageH * 0.12)} sag={Math.round(m.sag * 0.45)} />
          </div>
        )}
        {!use3d && !loading && count === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="text-sm text-titanium-muted">New pieces are on their way.</span>
          </div>
        )}

        {use3d && (
          <ul className="sr-only">
            {items.map((item, i) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => selectPiece(i)}
                  onFocus={() => {
                    setHovered(i);
                    sceneRef.current?.setFocus(i);
                  }}
                  onBlur={() => {
                    setHovered(null);
                    sceneRef.current?.setFocus(null);
                  }}
                  aria-current={i === active ? "true" : undefined}
                >
                  {item.name}
                  {item.price !== undefined ? `, ${formatPrice(item.price)}` : ""}
                </button>
              </li>
            ))}
          </ul>
        )}

        {use3d && selected !== null && items[selected] && (
          <RailSelection
            item={items[selected]}
            index={selected}
            count={count}
            onClose={closeSelection}
            onNavigate={selectPiece}
            onSheetResize={onSheetResize}
            photo={shownPhoto}
            onPhoto={(photo) => setRailPhoto({ index: selected, photo })}
            bagFrom={() => {
              const img = items[selected]?.images[shownPhoto] ?? items[selected]?.images[0];
              return {
                image: img ? sceneImageUrl(img) : undefined,
                from: sceneRef.current?.screenRect(selected) ?? undefined,
              };
            }}
          />
        )}

        {use3d && selected !== null && (
          <p
            className={`pointer-events-none absolute bottom-3 left-[32%] hidden -translate-x-1/2 rounded-full bg-white/80 px-3 py-1 text-[11px] font-medium text-ink/70 shadow-sm backdrop-blur transition-opacity duration-700 md:block ${
              spinHint ? "opacity-100" : "opacity-0"
            }`}
          >
            Drag the dress to turn it
          </p>
        )}

        {showDom && <Rope width={width} top={m.railTop} sag={m.sag} />}

        {showDom && items.map((item, i) => {
          const d = i - virtual;
          const near = Math.max(0, 1 - Math.abs(d));
          const x = d * m.step + m.spread * clamp(d, -1, 1);
          const scale = 0.94 + (m.activeScale - 0.94) * near;
          // Hang from wherever the rope is at this point.
          const y = ropeY(x, width, m.railTop, m.sag) - m.railTop;
          const isActive = i === active;
          const label = item.price !== undefined ? formatPrice(item.price) : "New";

          return (
            <div
              key={item.id}
              className="rail-item absolute left-1/2"
              style={{
                top: m.railTop - m.itemW * HOOK_Y,
                width: m.itemW,
                marginLeft: -m.itemW / 2,
                zIndex: 100 - Math.round(Math.abs(d) * 10),
                transform: `translate3d(${x}px,${y}px,0) scale(${scale})`,
                transformOrigin: "50% 0",
                transition: dragging ? "none" : `transform 750ms ${EASE}`,
              }}
            >
              <div
                className={`transition-[opacity,transform] duration-700 ${
                  entered ? "translate-y-0 opacity-100" : "-translate-y-8 opacity-0"
                }`}
                style={{ transitionDelay: entered ? `${120 + i * 70}ms` : "0ms", transitionTimingFunction: EASE }}
              >
                <div
                  style={{
                    transform: `rotate(${tilt}deg)`,
                    transformOrigin: `50% ${HOOK_Y * 100}%`,
                    transition: dragging
                      ? "transform 120ms linear"
                      : "transform 900ms cubic-bezier(0.34, 1.56, 0.64, 1)",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onGarmentClick(i)}
                    onMouseEnter={() => setHovered(i)}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => setHovered(i)}
                    onBlur={() => setHovered(null)}
                    aria-label={`${item.name}${item.price !== undefined ? `, ${label}` : ""}${
                      isActive ? " — open details" : ""
                    }`}
                    aria-current={isActive ? "true" : undefined}
                    className="group relative block w-full cursor-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-gold/40"
                  >
                    <div
                      className="rail-sway"
                      style={
                        {
                          "--sway-dur": `${4.6 + (i % 4) * 0.55}s`,
                          "--sway-delay": `${-(i * 0.83) % 4}s`,
                        } as React.CSSProperties
                      }
                    >
                      <div className="transition-transform duration-500 ease-out group-hover:translate-y-1">
                        <RailGarment item={item} priority={i < 4} sizes="(max-width: 640px) 160px, 220px" />
                      </div>
                    </div>

                    {/* Price tag tied to the hook */}
                    <span
                      aria-hidden
                      className="pointer-events-none absolute flex flex-col items-center"
                      style={{ left: "64%", top: m.itemW * 0.02 }}
                    >
                      <span className="h-3 w-px bg-eyebrow/60" />
                      <span
                        className={`rounded-[3px] px-1.5 py-[3px] text-[9px] font-semibold leading-none tracking-wide shadow-sm transition-colors duration-500 ${
                          isActive ? "bg-ink text-white" : "bg-white text-ink"
                        }`}
                      >
                        {label}
                      </span>
                    </span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {/* Soft fades at the edges */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 z-[200] w-10 sm:w-24"
          style={{ background: `linear-gradient(90deg, var(--rail-edge, ${STAGE_BG}), transparent)` }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 z-[200] w-10 sm:w-24"
          style={{ background: `linear-gradient(270deg, var(--rail-edge, ${STAGE_BG}), transparent)` }}
        />
      </div>

      {/* Info bar */}
      <div
        className={`relative mx-auto grid max-w-[1440px] grid-cols-1 items-end gap-5 px-5 transition-opacity duration-500 sm:grid-cols-[1fr_auto_1fr] sm:px-8 lg:px-12 ${hero ? "pb-6 sm:pb-8" : "pb-10 sm:pb-12"} ${
          selected !== null ? "pointer-events-none opacity-0" : ""
        }`}
        aria-hidden={selected !== null || undefined}
      >
        <div className="min-h-[64px]" aria-live="polite">
          {focusItem && (
            <div key={focusItem.id} className="rail-detail-copy">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-titanium-muted">
                {pad(focusIndex + 1)} / {pad(count)}
              </p>
              <p className="mt-1 font-display text-xl leading-tight text-ink">{focusItem.name}</p>
              <div className="mt-1 flex items-center gap-3 text-sm">
                {focusItem.price !== undefined && (
                  <span className="text-ink">{formatPrice(focusItem.price)}</span>
                )}
                <button
                  type="button"
                  onClick={() => (use3d ? selectPiece(focusIndex) : setDetail(focusIndex))}
                  className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold underline-offset-4 hover:underline"
                >
                  View details
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="order-first flex flex-col items-center gap-3 sm:order-none">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => goTo(active - 1)}
              disabled={active === 0}
              aria-label="Previous piece"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 text-ink transition hover:border-ink disabled:opacity-30"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="relative h-[2px] w-28 overflow-hidden rounded-full bg-ink/10 sm:w-40">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-ink"
                style={{
                  width: `${Math.max(8, progress * 100)}%`,
                  transition: dragging ? "none" : `width 750ms ${EASE}`,
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => goTo(active + 1)}
              disabled={active >= count - 1}
              aria-label="Next piece"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 text-ink transition hover:border-ink disabled:opacity-30"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <p className="hidden text-[10px] uppercase tracking-[0.2em] text-titanium-muted sm:block">
            Drag to browse · Click to look closer
          </p>
        </div>

        <div className={`text-left sm:text-right ${hero ? "hidden sm:block" : ""}`}>
          <p className="text-xs leading-relaxed text-titanium-muted">
            Hand-finished embroidery on breathable fabrics.
            <br className="hidden sm:block" /> Cut to drape, made to last.
          </p>
          <Link
            href={ctaHref}
            className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-gold underline-offset-[6px] hover:underline"
          >
            {ctaLabel}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {detail !== null && items[detail] && (
        <GarmentDetail
          items={items}
          index={detail}
          onNavigate={openDetailFromOverlay}
          onClose={closeDetail}
        />
      )}
    </section>
  );
}
