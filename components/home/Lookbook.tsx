"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Plus, X } from "lucide-react";
import type { Look, Product } from "@/lib/types";
import { useSwipeRail } from "@/components/home/lookbook/useSwipeRail";
import ShopSheet from "@/components/home/lookbook/ShopSheet";
import LookBoard from "@/components/home/lookbook/LookBoard";

type Props = {
  /** Styled looks from the database. When there are none, products are shown as single-piece looks. */
  looks?: Look[];
  products?: Product[];
  eyebrow?: string;
  title?: string;
};

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/** Virtual camera: distance to the stage, and how far back each neighbouring look stands. */
const CAMERA = { perspective: 1200, depthStep: 300 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pad = (n: number) => String(n).padStart(2, "0");
const price = (n?: number) => (typeof n === "number" ? `₹${n.toLocaleString("en-IN")}` : "");
const words = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];

/** Products without a styled look become one-piece looks, shown as framed photos. */
function looksFromProducts(products: Product[]): Look[] {
  return products
    .filter((p) => p.images?.[0]?.url)
    .map((p) => ({
      _id: `p-${p._id}`,
      title: p.name,
      image: { url: p.images![0].url, width: 600, height: 900 },
      cutout: false,
      pieces: [{ product: p, x: 50, y: 40 }],
    }));
}

function metricsFor(width: number) {
  const mobile = width < 640;
  const figH = mobile ? 430 : width < 1024 ? 500 : 560;
  return {
    mobile,
    figH,
    stageH: figH + (mobile ? 120 : 140),
    /** Horizontal distance between neighbouring looks (before perspective). */
    step: mobile ? width * 0.62 : Math.min(400, width * 0.27),
    floor: mobile ? 46 : 56,
  };
}

/** Project a look standing `z` px from the stage plane: on-screen scale and how far its feet rise. */
function project(z: number, figH: number) {
  const s = CAMERA.perspective / (CAMERA.perspective - z);
  return { s, rise: (1 - s) * figH * 0.42 };
}

export default function Lookbook({ looks: given, products = [], eyebrow = "Lookbook", title = "The Winter '26 Edit" }: Props) {
  const looks = useMemo(() => (given?.length ? given : looksFromProducts(products)), [given, products]);
  const count = looks.length;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const figRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [width, setWidth] = useState(1200);
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(false);
  const [shopping, setShopping] = useState<Product | null>(null);
  const [hover, setHover] = useState<number | null>(null);

  const m = metricsFor(width);

  useEffect(() => {
    setActive(Math.min(1, Math.max(0, count - 1)));
  }, [count]);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(node);
    return () => ro.disconnect();
  }, [count]);

  const goTo = useCallback(
    (i: number) => {
      setActive(clamp(i, 0, count - 1));
    },
    [count]
  );

  const { drag, dragging, onPointerDown, wasDrag } = useSwipeRail({
    count,
    step: m.step,
    active,
    onSettle: goTo,
  });

  // Swiping while a look is in focus steps back out to the line-up.
  useEffect(() => {
    if (dragging) setFocused(false);
  }, [dragging]);

  const onLookClick = (i: number) => {
    if (wasDrag()) return;
    if (i !== active) {
      setFocused(false);
      goTo(i);
    } else if (!focused) setFocused(true);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setFocused(false);
      goTo(active - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setFocused(false);
      goTo(active + 1);
    } else if (e.key === "Escape" && focused) {
      setFocused(false);
    }
  };

  if (!count) return null;

  const virtual = active - drag / m.step;
  const current = looks[active];
  const pieceCount = current.pieces.length;
  const subtitle = `${words[count] ?? count} looks, styled head to toe. Tap a look, then a pin to shop the piece.`;

  return (
    <section id="lookbook" aria-labelledby="lookbook-title" className="lookbook-section relative overflow-hidden bg-studio-2">
      {/* Studio: a seamless backdrop curving into the floor. */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            background:
              "var(--studio-bg, linear-gradient(180deg, rgb(var(--c-studio-1)) 0%, rgb(var(--c-studio-2)) 48%, rgb(var(--c-studio-3)) 78%, rgb(var(--c-studio-4)) 100%))",
          }}
        />
        <div className="absolute left-1/2 top-[30%] h-[70%] w-[120%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgb(var(--c-studio-glow)/0.85),rgb(var(--c-studio-glow)/0))]" />
      </div>

      <div className="relative mx-auto max-w-[1440px] px-5 pt-12 sm:px-8 sm:pt-16 lg:px-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-eyebrow">{eyebrow}</p>
            <h2 id="lookbook-title" className="mt-2 font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
              {title}
            </h2>
            <p className="mt-2 max-w-md text-sm text-titanium-muted">{subtitle}</p>
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => {
                setFocused(false);
                goTo(active - 1);
              }}
              disabled={active === 0}
              aria-label="Previous look"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-ink/15 bg-white/40 text-ink backdrop-blur transition hover:border-ink disabled:opacity-30"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setFocused(false);
                goTo(active + 1);
              }}
              disabled={active >= count - 1}
              aria-label="Next look"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-ink/15 bg-white/40 text-ink backdrop-blur transition hover:border-ink disabled:opacity-30"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Stage */}
      <div
        ref={stageRef}
        role="region"
        aria-roledescription="carousel"
        aria-label="Lookbook"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
        onDragStart={(e) => e.preventDefault()}
        className={`relative mt-2 select-none outline-none [touch-action:pan-y] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold/30 ${
          dragging ? "cursor-grabbing" : "cursor-grab"
        }`}
        style={{
          // Phones make room under the model for the strip of pieces.
          height: m.stageH + (focused && m.mobile ? 210 : 0),
          transition: `height 700ms ${EASE}`,
        }}
      >
        {/* Look label + close, while a look is in focus */}
        <div
          className={`absolute inset-x-0 top-2 z-[80] mx-auto flex max-w-[1440px] items-start justify-between px-5 transition-opacity duration-500 sm:px-8 lg:px-12 ${
            focused ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-titanium-muted">Look {pad(active + 1)}</p>
            <p className="font-display text-xl text-ink">{current.title}</p>
          </div>
          <button
            type="button"
            onClick={() => setFocused(false)}
            aria-label="Back to all looks"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-ink shadow-sm ring-1 ring-black/5 backdrop-blur transition hover:bg-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {looks.map((look, i) => {
          const d = i - virtual;
          const dist = Math.abs(d);
          const isActive = i === active;
          const aspect = look.image.width / look.image.height;
          const figW = Math.round(m.figH * (look.cutout === false ? 2 / 3 : aspect));

          // Line-up: neighbours stand further back. In focus: the chosen look steps
          // forward and the others walk out of frame.
          let x = d * m.step;
          let z = -Math.min(dist, 3) * CAMERA.depthStep;
          let opacity = dist > 2.7 ? 0 : 1 - 0.12 * Math.min(dist, 2);
          let blur = Math.min(dist, 2.2) * (m.mobile ? 2.2 : 2.6);
          if (focused) {
            x = d * m.step * 2.8;
            z = isActive ? (m.mobile ? -300 : 140) : -CAMERA.depthStep;
            opacity = isActive ? 1 : 0;
            blur = isActive ? 0 : 6;
          } else if (hover === i && dist < 0.5) {
            z += 30;
          }
          const { s, rise } = project(z, m.figH);
          // In focus on wider screens the model steps left to make room for her pieces.
          if (focused && isActive && !m.mobile) x = (-width * 0.25) / s;
          const lift = focused && isActive ? (m.mobile ? 250 : 34) : 0;

          return (
            <div
              key={look._id}
              className="absolute left-1/2"
              style={{
                bottom: m.floor,
                width: figW,
                height: m.figH,
                marginLeft: -figW / 2,
                zIndex: 60 - Math.round(dist * 10),
                transform: `translate3d(${(x * s).toFixed(1)}px, ${(-rise - lift).toFixed(1)}px, 0) scale(${s.toFixed(4)})`,
                transformOrigin: "50% 100%",
                opacity,
                transition: dragging
                  ? "none"
                  : `transform 850ms ${EASE}, opacity 650ms ${EASE}, filter 650ms ${EASE}`,
                pointerEvents: opacity < 0.05 ? "none" : undefined,
              }}
            >
              {/* Contact shadow on the studio floor */}
              <div
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-full -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(28,40,30,0.28),rgba(28,40,30,0))]"
                style={{ width: Math.max(figW * 1.25, 160), height: 34 }}
              />

              <button
                ref={(n) => {
                  figRefs.current[i] = n;
                }}
                type="button"
                onClick={() => onLookClick(i)}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover((h) => (h === i ? null : h))}
                aria-label={`Look ${i + 1}: ${look.title}${isActive && !focused ? ", see it up close" : ""}`}
                aria-current={isActive ? "true" : undefined}
                tabIndex={focused && !isActive ? -1 : 0}
                className={`relative block h-full w-full cursor-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-gold/50 ${
                  look.cutout === false
                    ? "overflow-hidden rounded-[24px] bg-white shadow-[0_24px_48px_-28px_rgba(18,36,26,0.45)]"
                    : "rounded-2xl"
                }`}
                style={{
                  filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none",
                  transition: dragging ? "none" : `filter 650ms ${EASE}`,
                }}
              >
                <Image
                  src={look.image.url}
                  alt={look.title}
                  fill
                  draggable={false}
                  priority={dist <= 1.5}
                  sizes={`${Math.round(figW * 1.2)}px`}
                  className={look.cutout === false ? "object-cover" : "object-contain object-bottom drop-shadow-[0_18px_22px_rgba(28,40,30,0.12)]"}
                />
              </button>

              {/* Shop-the-piece pins */}
              {isActive &&
                look.pieces.map((piece, n) => (
                  <button
                    key={`${piece.product._id}-${n}`}
                    type="button"
                    onClick={() => setShopping(piece.product)}
                    aria-label={`Shop piece ${n + 1}: ${piece.product.name}`}
                    tabIndex={focused ? 0 : -1}
                    className={`absolute z-10 -translate-x-1/2 -translate-y-1/2 transition-all duration-500 ${
                      focused ? "scale-100 opacity-100" : "pointer-events-none scale-50 opacity-0"
                    }`}
                    style={{
                      left: `${piece.x}%`,
                      top: `${piece.y}%`,
                      transitionTimingFunction: EASE,
                      transitionDelay: focused ? `${350 + n * 120}ms` : "0ms",
                    }}
                  >
                    <span className="absolute inset-0 animate-ping rounded-full bg-white/70 [animation-duration:2s]" />
                    <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-ink shadow-[0_4px_14px_rgba(0,0,0,0.18)] ring-1 ring-black/5">
                      {n + 1}
                    </span>
                  </button>
                ))}
            </div>
          );
        })}

        {focused && (
          <LookBoard
            key={current._id}
            look={current}
            suggestions={products}
            mobile={m.mobile}
            origin={() => figRefs.current[active]?.getBoundingClientRect() ?? null}
            onShop={setShopping}
          />
        )}

        {/* Caption + progress, under the floor line */}
        <div className="absolute inset-x-0 bottom-3 z-[70] flex flex-col items-center gap-2">
          <p
            className={`text-[10px] font-semibold uppercase tracking-[0.2em] text-titanium-muted transition-opacity duration-500 ${
              focused && !m.mobile ? "opacity-100" : "opacity-0"
            }`}
            aria-hidden={!focused}
          >
            Tap a piece to shop it · + adds it to your bag
          </p>
          <div className="h-[2px] w-24 overflow-hidden rounded-full bg-ink/10">
            <div
              className="h-full rounded-full bg-ink"
              style={{
                width: `${((clamp(virtual, 0, count - 1) + 1) / count) * 100}%`,
                transition: dragging ? "none" : `width 850ms ${EASE}`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Pieces in the current look */}
      <div className="relative mx-auto max-w-[1440px] px-5 pb-12 pt-6 sm:px-8 sm:pb-16 lg:px-12">
        <div className="flex items-baseline justify-between">
          <p key={`t-${current._id}`} className="lookbook-swap font-display text-lg text-ink">
            {current.title}
          </p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-titanium-muted">
            {pieceCount} {pieceCount === 1 ? "piece" : "pieces"}
          </p>
        </div>
        <div
          key={`p-${current._id}`}
          className="lookbook-swap -mx-5 mt-3 flex snap-x gap-3 overflow-x-auto scroll-px-5 px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {current.pieces.map((piece, n) => (
            <div
              key={`${piece.product._id}-${n}`}
              className="flex w-[270px] shrink-0 snap-start items-center gap-3 rounded-2xl bg-white/90 p-2.5 pr-3 shadow-[0_10px_30px_-20px_rgba(18,36,26,0.4)] ring-1 ring-black/5 backdrop-blur"
            >
              <button
                type="button"
                onClick={() => setShopping(piece.product)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                aria-label={`${piece.product.name}, ${price(piece.product.price)}`}
              >
                <span className="relative h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-petal">
                  {piece.product.images?.[0]?.url && (
                    <Image src={piece.product.images[0].url} alt="" fill sizes="48px" className="object-cover" />
                  )}
                  <span className="absolute left-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[9px] font-semibold text-ink shadow">
                    {n + 1}
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium text-ink">{piece.product.name}</span>
                  <span className="mt-0.5 block text-xs text-titanium-muted">{price(piece.product.price)}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShopping(piece.product)}
                aria-label={`Add ${piece.product.name} to bag`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-ink transition hover:border-ink"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {shopping && <ShopSheet product={shopping} onClose={() => setShopping(null)} />}
    </section>
  );
}
