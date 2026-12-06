"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import toast from "react-hot-toast";
import { ArrowLeft, ArrowRight, ArrowUpRight, X, ChevronLeft, ChevronRight } from "lucide-react";
import { useCart } from "@/context/CartContext";
import type { ProductColor } from "@/lib/types";
import KurtiIllustration from "./KurtiIllustration";
import { Hanger, formatPrice, type RailItem } from "./RailGarment";
import { KURTI_PALETTES, type KurtiVariant } from "./kurtiData";

export const DEFAULT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

export const ILLUSTRATION_COLORS: (ProductColor & { variant: KurtiVariant })[] = (
  Object.keys(KURTI_PALETTES) as KurtiVariant[]
).map((variant) => ({
  variant,
  name: variant.charAt(0).toUpperCase() + variant.slice(1),
  hex: KURTI_PALETTES[variant].base,
}));

const pad = (n: number) => String(n).padStart(2, "0");

export default function GarmentDetail({
  items,
  index,
  onNavigate,
  onClose,
}: {
  items: RailItem[];
  index: number;
  onNavigate: (index: number) => void;
  onClose: () => void;
}) {
  const item = items[index];
  const product = item.product;
  const { addToCart } = useCart();

  const [leaving, setLeaving] = useState(false);
  const [view, setView] = useState(0);
  const [size, setSize] = useState<string | null>(null);
  const [colorIdx, setColorIdx] = useState(0);
  const [adding, setAdding] = useState(false);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const colors: (ProductColor & { variant?: KurtiVariant })[] = product
    ? product.colors ?? []
    : ILLUSTRATION_COLORS;
  const sizes = product?.sizes?.length ? product.sizes : DEFAULT_SIZES;
  const soldOut = product?.stock === 0;
  const hasDiscount = !!item.mrp && !!item.price && item.mrp > item.price;

  // Fresh selection for every garment.
  useEffect(() => {
    setView(0);
    setSize(null);
    setColorIdx(product ? 0 : Math.max(0, ILLUSTRATION_COLORS.findIndex((c) => c.variant === item.variant)));
  }, [item.id, item.variant, product]);

  const close = useCallback(() => {
    setLeaving(true);
    window.setTimeout(onClose, 300);
  }, [onClose]);

  const go = useCallback(
    (dir: -1 | 1) => {
      const next = index + dir;
      if (next >= 0 && next < items.length) onNavigate(next);
    },
    [index, items.length, onNavigate]
  );

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, go]);

  const handleAdd = async () => {
    if (!product) return;
    if (sizes.length && !size) {
      toast.error("Please choose a size");
      return;
    }
    try {
      setAdding(true);
      await addToCart(product._id, 1);
      toast.success("Added to bag");
    } catch (err: any) {
      toast.error(err?.message || "Failed to add to bag");
    } finally {
      setAdding(false);
    }
  };

  const activeColor = colors[colorIdx];
  const photos = item.images.slice(0, 4);
  const image = photos[view] ?? photos[0];
  const step = (d: number) => photos.length > 1 && setView((v) => (v + d + photos.length) % photos.length);
  const swipeStart = useRef<number | null>(null);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
      className={`fixed inset-0 z-[100] overflow-y-auto bg-white ${
        leaving ? "rail-detail-out" : "rail-detail-in"
      }`}
    >
      <button
        ref={closeRef}
        type="button"
        onClick={close}
        aria-label="Close"
        className="fixed right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-ink shadow-sm ring-1 ring-black/5 transition hover:bg-petal sm:right-6 sm:top-6"
      >
        <X className="h-5 w-5" />
      </button>

      <div className="mx-auto grid min-h-full max-w-6xl grid-cols-1 items-center gap-6 px-5 pb-10 pt-16 md:grid-cols-[1.25fr_1fr] md:gap-12 md:px-10 md:py-10">
        {/* Garment */}
        <div key={`img-${item.id}-${view}`} className="rail-detail-img relative mx-auto w-full max-w-[460px]">
          <div className="pointer-events-none absolute -top-16 left-1/2 h-16 w-px -translate-x-1/2 bg-gradient-to-b from-transparent to-[#B8955A]/70 md:-top-[40vh] md:h-[40vh]" />
          {image ? (
            <div
              className="relative mx-auto h-[52vh] w-full touch-pan-y md:h-[78vh]"
              onPointerDown={(e) => {
                swipeStart.current = e.clientX;
              }}
              onPointerUp={(e) => {
                if (swipeStart.current === null) return;
                const dx = e.clientX - swipeStart.current;
                swipeStart.current = null;
                if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
              }}
            >
              <Hanger className="absolute left-1/2 top-0 z-10 w-[46%] -translate-x-1/2" />
              <div className="absolute inset-x-0 bottom-0 top-[5%]">
                <Image
                  src={image}
                  alt={item.name}
                  fill
                  priority
                  sizes="(max-width: 768px) 90vw, 460px"
                  className="object-contain object-top"
                  draggable={false}
                />
              </div>
              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => step(-1)}
                    aria-label="Previous photo"
                    className="absolute left-0 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink shadow-md ring-1 ring-black/5 backdrop-blur transition hover:bg-white"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => step(1)}
                    aria-label="Next photo"
                    className="absolute right-0 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink shadow-md ring-1 ring-black/5 backdrop-blur transition hover:bg-white"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="mx-auto w-[58%] max-w-[300px] md:w-[70%]">
              <KurtiIllustration
                variant={activeColor?.variant ?? item.variant}
                title={item.name}
                hemExtra={item.drop}
              />
            </div>
          )}
        </div>

        {/* Details */}
        <div key={`copy-${item.id}`} className="rail-detail-copy mx-auto w-full max-w-sm">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-titanium-muted">
            {pad(index + 1)} / {pad(items.length)}
          </p>
          <h3 className="mt-2 font-display text-3xl font-medium leading-tight text-ink">
            {item.name}
          </h3>
          {item.price !== undefined ? (
            <p className="mt-2 flex items-baseline gap-2 text-lg text-ink">
              {formatPrice(item.price)}
              {hasDiscount && (
                <span className="text-sm text-titanium-muted line-through">
                  {formatPrice(item.mrp)}
                </span>
              )}
            </p>
          ) : (
            <p className="mt-2 text-sm text-titanium-muted">From the new collection</p>
          )}

          {photos.length > 1 && (
            <div className="mt-5 grid max-w-[300px] grid-cols-4 gap-2" role="tablist" aria-label={`${item.name} photos`}>
              {photos.map((src, i) => (
                <button
                  key={`${src}-${i}`}
                  type="button"
                  role="tab"
                  aria-selected={view === i}
                  aria-label={`Photo ${i + 1} of ${photos.length}`}
                  onClick={() => setView(i)}
                  className={`relative aspect-[3/4] overflow-hidden rounded-lg bg-petal transition-all duration-300 ${
                    view === i ? "ring-2 ring-ink ring-offset-2" : "opacity-60 hover:opacity-100"
                  }`}
                >
                  <Image src={src} alt="" fill sizes="72px" className="object-cover" />
                </button>
              ))}
            </div>
          )}

          {colors.length > 0 && (
            <div className="mt-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-titanium-muted">
                Colour <span className="ml-1 normal-case tracking-normal text-ink">{activeColor?.name}</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {colors.map((c, i) => (
                  <button
                    key={`${c.name}-${i}`}
                    type="button"
                    onClick={() => setColorIdx(i)}
                    aria-label={c.name}
                    aria-pressed={colorIdx === i}
                    className={`h-8 w-8 rounded-full ring-offset-2 transition ${
                      colorIdx === i ? "ring-2 ring-ink" : "ring-1 ring-black/10 hover:ring-black/30"
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
          )}

          {product && (
            <div className="mt-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-titanium-muted">
                Size
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    aria-pressed={size === s}
                    className={`flex h-10 min-w-10 items-center justify-center rounded-full border px-3 text-xs font-medium transition ${
                      size === s
                        ? "border-ink bg-ink text-white"
                        : "border-neutral-300 text-ink hover:border-ink"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {product ? (
            <button
              type="button"
              onClick={handleAdd}
              disabled={adding || soldOut}
              className="mt-8 flex h-12 w-full items-center justify-center rounded-full bg-ink text-sm font-medium text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
            >
              {soldOut ? "Sold out" : adding ? "Adding…" : "Add to cart"}
            </button>
          ) : (
            <Link
              href={item.href}
              className="mt-8 flex h-12 w-full items-center justify-center rounded-full bg-ink text-sm font-medium text-white transition hover:bg-black"
            >
              Shop the collection
            </Link>
          )}

          <div className="mt-5 flex items-center justify-between border-t border-neutral-200 pt-4 text-xs">
            <span className="truncate pr-4 text-titanium-muted">{item.name}</span>
            <Link
              href={item.href}
              className="inline-flex shrink-0 items-center gap-1 font-medium text-ink underline-offset-4 hover:underline"
            >
              View product page <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-8 flex items-center gap-2">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={index === 0}
              aria-label="Previous piece"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-300 text-ink transition hover:border-ink disabled:opacity-30"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              disabled={index === items.length - 1}
              aria-label="Next piece"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-300 text-ink transition hover:border-ink disabled:opacity-30"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={close}
              className="ml-auto text-xs font-medium text-titanium-muted underline-offset-4 hover:text-ink hover:underline"
            >
              Back to the rail
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
