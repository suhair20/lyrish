"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Plus, X } from "lucide-react";
import type { Product } from "@/lib/types";
import { useSwipeRail } from "@/components/home/lookbook/useSwipeRail";
import ShopSheet from "@/components/home/lookbook/ShopSheet";

type Props = {
  /** Each product is one look: its first photo should show a model wearing it. */
  products: Product[];
  eyebrow?: string;
  title?: string;
  subtitle?: string;
};

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/** Where the "shop this piece" dot sits on the photo, roughly on the kurti's chest. */
const PIN = { left: "50%", top: "40%" };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pad = (n: number) => String(n).padStart(2, "0");
const price = (n?: number) => (typeof n === "number" ? `₹${n.toLocaleString("en-IN")}` : "");

function metricsFor(width: number) {
  const cardW = width < 640 ? Math.round(width * 0.54) : width < 1024 ? 260 : 300;
  const cardH = Math.round(cardW * 1.5);
  return {
    cardW,
    cardH,
    step: cardW * 0.88,
    sideScale: 0.8,
    focusScale: width < 640 ? 1.32 : 1.22,
  };
}

export default function Lookbook({
  products,
  eyebrow = "Lookbook",
  title = "Styled head to toe.",
  subtitle = "Swipe through the looks. Tap one to see it up close.",
}: Props) {
  const looks = products.filter((p) => p.images?.[0]?.url);
  const count = looks.length;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(1200);
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(false);
  const [shopping, setShopping] = useState<Product | null>(null);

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

  const goTo = useCallback((i: number) => setActive(clamp(i, 0, count - 1)), [count]);

  const { drag, dragging, onPointerDown, wasDrag } = useSwipeRail({
    count,
    step: m.step,
    active,
    onSettle: goTo,
  });

  // Keep the active piece visible in the strip below.
  useEffect(() => {
    const strip = stripRef.current;
    const card = strip?.querySelector<HTMLElement>(`[data-look="${active}"]`);
    if (!strip || !card) return;
    strip.scrollTo({
      left: card.offsetLeft - strip.clientWidth / 2 + card.clientWidth / 2,
      behavior: "smooth",
    });
  }, [active]);

  const onLookClick = (i: number) => {
    if (wasDrag()) return;
    if (i !== active) goTo(i);
    else if (!focused) setFocused(true);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goTo(active - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goTo(active + 1);
    } else if (e.key === "Escape" && focused) {
      setFocused(false);
    }
  };

  if (!count) return null;

  const virtual = active - drag / m.step;
  const stageH = m.cardH * m.focusScale + 36;
  const current = looks[active];

  return (
    <section id="lookbook" aria-labelledby="lookbook-title" className="relative overflow-hidden bg-[#F3F6EF]">
      <div className="mx-auto max-w-[1440px] px-5 pt-12 sm:px-8 sm:pt-16 lg:px-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-[#6E7C70]">{eyebrow}</p>
            <h2
              id="lookbook-title"
              className="mt-2 font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl"
            >
              {title}
            </h2>
            <p className="mt-2 max-w-md text-sm text-titanium-muted">{subtitle}</p>
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => goTo(active - 1)}
              disabled={active === 0}
              aria-label="Previous look"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-ink/15 text-ink transition hover:border-ink disabled:opacity-30"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => goTo(active + 1)}
              disabled={active >= count - 1}
              aria-label="Next look"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-ink/15 text-ink transition hover:border-ink disabled:opacity-30"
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
        className={`relative mt-6 select-none outline-none [touch-action:pan-y] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold/30 ${
          dragging ? "cursor-grabbing" : "cursor-grab"
        }`}
        style={{ height: stageH }}
      >
        {/* Look label + close, while a look is in focus */}
        <div
          className={`absolute inset-x-0 top-0 z-[60] mx-auto flex max-w-[1440px] items-start justify-between px-5 transition-opacity duration-500 sm:px-8 lg:px-12 ${
            focused ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-titanium-muted">
              Look {pad(active + 1)}
            </p>
            <p className="font-display text-lg text-ink">{current?.name}</p>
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

        {/* Floor shadow */}
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-3 left-1/2 h-8 w-[70%] max-w-[900px] -translate-x-1/2 rounded-[50%] bg-ink/[0.07] blur-xl"
        />

        {looks.map((look, i) => {
          const d = i - virtual;
          const near = Math.max(0, 1 - Math.abs(d));
          const far = Math.min(1, Math.abs(d));
          const isActive = i === active;

          let x = d * m.step;
          let scale = m.sideScale + (1 - m.sideScale) * near;
          let opacity = Math.abs(d) > 2.6 ? 0 : 1 - 0.25 * far;
          if (focused) {
            // The chosen look steps forward; the others walk out of frame.
            x = d * m.step * 2.6;
            scale = 1 + (m.focusScale - 1) * near;
            opacity = near;
          }

          return (
            <div
              key={look._id}
              className="absolute bottom-6 left-1/2"
              style={{
                width: m.cardW,
                height: m.cardH,
                marginLeft: -m.cardW / 2,
                zIndex: 50 - Math.round(Math.abs(d) * 10),
                transform: `translate3d(${x}px,0,0) scale(${scale})`,
                transformOrigin: "50% 100%",
                opacity,
                filter: far > 0.05 && !focused ? `blur(${(far * 1.6).toFixed(2)}px)` : "none",
                transition: dragging
                  ? "none"
                  : `transform 800ms ${EASE}, opacity 600ms ${EASE}, filter 600ms ${EASE}`,
              }}
            >
              <button
                type="button"
                onClick={() => onLookClick(i)}
                aria-label={`Look ${i + 1}: ${look.name}${isActive && !focused ? " — see it up close" : ""}`}
                aria-current={isActive ? "true" : undefined}
                tabIndex={focused && !isActive ? -1 : 0}
                className="relative block h-full w-full cursor-[inherit] overflow-hidden rounded-[26px] bg-white shadow-[0_24px_48px_-28px_rgba(18,36,26,0.45)] outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
              >
                <Image
                  src={look.images![0].url}
                  alt={look.name}
                  fill
                  draggable={false}
                  priority={Math.abs(i - active) <= 1}
                  sizes="(max-width: 640px) 75vw, 400px"
                  className="object-cover"
                />
              </button>

              {/* Shop-the-piece dot */}
              {isActive && (
                <button
                  type="button"
                  onClick={() => setShopping(look)}
                  aria-label={`Shop ${look.name}`}
                  tabIndex={focused ? 0 : -1}
                  className={`absolute z-10 -translate-x-1/2 -translate-y-1/2 transition-all duration-500 ${
                    focused ? "scale-100 opacity-100 delay-300" : "pointer-events-none scale-50 opacity-0"
                  }`}
                  style={{ left: PIN.left, top: PIN.top, transitionTimingFunction: EASE }}
                >
                  <span className="absolute inset-0 animate-ping rounded-full bg-white/70" />
                  <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-ink shadow-md ring-1 ring-black/5">
                    1
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      <p
        className={`text-center text-[10px] font-semibold uppercase tracking-[0.2em] text-titanium-muted transition-opacity duration-500 ${
          focused ? "opacity-100" : "opacity-0"
        }`}
        aria-hidden={!focused}
      >
        Tap the dot to shop the piece
      </p>

      {/* Progress */}
      <div className="mx-auto mt-3 h-[2px] w-24 overflow-hidden rounded-full bg-ink/10">
        <div
          className="h-full rounded-full bg-ink"
          style={{
            width: `${((clamp(virtual, 0, count - 1) + 1) / count) * 100}%`,
            transition: dragging ? "none" : `width 800ms ${EASE}`,
          }}
        />
      </div>

      {/* Pieces */}
      <div className="mx-auto max-w-[1440px] px-5 pb-12 pt-8 sm:px-8 sm:pb-16 lg:px-12">
        <div className="flex items-baseline justify-between">
          <p className="font-display text-lg text-ink">The Kurti Edit</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-titanium-muted">
            {count} pieces
          </p>
        </div>
        <div
          ref={stripRef}
          className="-mx-5 mt-3 flex snap-x gap-3 overflow-x-auto scroll-px-5 px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {looks.map((look, i) => (
            <div
              key={look._id}
              data-look={i}
              className={`flex w-[260px] shrink-0 snap-start items-center gap-3 rounded-2xl bg-white p-2.5 pr-3 transition ${
                i === active ? "ring-2 ring-ink" : "ring-1 ring-black/5"
              }`}
            >
              <button
                type="button"
                onClick={() => goTo(i)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                aria-label={`Show look ${i + 1}: ${look.name}`}
              >
                <span className="relative h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-petal">
                  <Image src={look.images![0].url} alt="" fill sizes="48px" className="object-cover" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium text-ink">{look.name}</span>
                  <span className="mt-0.5 block text-xs text-titanium-muted">{price(look.price)}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShopping(look)}
                aria-label={`Add ${look.name} to bag`}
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
