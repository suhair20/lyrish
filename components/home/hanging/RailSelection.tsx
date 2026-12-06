"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import toast from "react-hot-toast";
import { ArrowLeft, ArrowRight, ArrowUpRight, Maximize2, X } from "lucide-react";
import { useCart } from "@/context/CartContext";
import type { AddToBagOptions } from "@/lib/addToBag";
import { formatPrice, type RailItem } from "./RailGarment";
import { DEFAULT_SIZES } from "./GarmentDetail";
import Image from "next/image";
import { Lightbox } from "@/components/product/ProductGallery";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Product panel beside a piece taken off the 3D rail: sizes, colour, add to cart.
 * A card at the side on wider screens, a bottom sheet on phones.
 */
export default function RailSelection({
  item,
  index,
  count,
  onClose,
  onNavigate,
  bagFrom,
  onSheetResize,
  photo = 0,
  onPhoto,
}: {
  item: RailItem;
  index: number;
  count: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
  /** Where the add-to-bag animation starts (the piece on screen). */
  bagFrom: () => AddToBagOptions;
  /** Height covered at the bottom of the window (0 when the panel sits at the side). */
  onSheetResize?: (px: number) => void;
  /** Which photo hangs on the rail. */
  photo?: number;
  /** Hang another of the piece's photos. */
  onPhoto?: (photo: number) => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  // A bottom sheet on phones lives on <body>, above every section; a side card stays on the stage.
  const [sheet, setSheet] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setSheet(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const node = rootRef.current;
    if (!node || !onSheetResize) return;
    const report = () => onSheetResize(window.innerWidth < 768 ? node.offsetHeight : 0);
    const ro = new ResizeObserver(report);
    ro.observe(node);
    window.addEventListener("resize", report);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", report);
      onSheetResize(0);
    };
  }, [onSheetResize, sheet]);
  const product = item.product;
  const { addToCart } = useCart();
  const [size, setSize] = useState<string | null>(null);
  const [colorIdx, setColorIdx] = useState(0);
  const [adding, setAdding] = useState(false);

  const sizes = product?.sizes?.length ? product.sizes : DEFAULT_SIZES;
  const colors = product?.colors ?? [];
  const soldOut = product?.stock === 0;
  const hasDiscount = !!item.mrp && !!item.price && item.mrp > item.price;

  useEffect(() => {
    setSize(null);
    setColorIdx(0);
  }, [item.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && index > 0) onNavigate(index - 1);
      else if (e.key === "ArrowRight" && index < count - 1) onNavigate(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onNavigate, index, count]);

  const handleAdd = async () => {
    if (!product) return;
    if (sizes.length && !size) {
      toast.error("Please choose a size");
      return;
    }
    try {
      setAdding(true);
      await addToCart(product._id, 1, bagFrom());
    } catch (err: any) {
      toast.error(err?.message || "Failed to add to bag");
    } finally {
      setAdding(false);
    }
  };

  const panel = (
    <div
      ref={rootRef}
      role="dialog"
      aria-label={item.name}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="rail-panel fixed inset-x-0 bottom-0 z-[70] max-h-[52svh] overflow-y-auto rounded-t-3xl bg-[#FFFFFF] px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-[#151515] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.45)] md:absolute md:inset-x-auto md:bottom-auto md:right-[5%] md:top-1/2 md:z-[210] md:max-h-none md:w-[340px] md:rounded-2xl md:p-7 md:shadow-[0_30px_80px_-30px_rgba(0,0,0,0.55)] lg:right-[8%]"
    >
      <div key={item.id} className="rail-panel-copy">
        <div className="flex items-start justify-between gap-3">
          <p className="pt-1 text-[11px] font-semibold tracking-[0.2em] text-[#7A7A7A]">
            {pad(index + 1)} / {pad(count)}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to the rail"
            className="-mr-2 -mt-2 flex h-9 w-9 items-center justify-center rounded-full text-[#7A7A7A] transition hover:bg-[#F2F2F2] hover:text-[#151515]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mt-0.5 font-display text-[1.4rem] font-medium md:mt-1 md:text-2xl leading-tight md:text-[1.75rem]">{item.name}</h3>
        {item.price !== undefined ? (
          <p className="mt-1.5 flex items-baseline gap-2 text-base">
            {formatPrice(item.price)}
            {hasDiscount && (
              <span className="text-sm text-[#A3A3A3] line-through">{formatPrice(item.mrp)}</span>
            )}
          </p>
        ) : (
          <p className="mt-1.5 text-sm text-[#7A7A7A]">From the new collection</p>
        )}

        <RailPhotos name={item.name} images={item.images} active={photo} onPick={onPhoto} />

        {colors.length > 0 && (
          <div className="mt-3 md:mt-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#7A7A7A]">
              Colour <span className="ml-1 normal-case tracking-normal text-[#151515]">{colors[colorIdx]?.name}</span>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {colors.map((c, i) => (
                <button
                  key={`${c.name}-${i}`}
                  type="button"
                  onClick={() => setColorIdx(i)}
                  aria-label={c.name}
                  aria-pressed={colorIdx === i}
                  className={`h-7 w-7 rounded-full ring-offset-2 transition ${
                    colorIdx === i ? "ring-2 ring-[#151515]" : "ring-1 ring-black/10 hover:ring-black/30"
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>
        )}

        {product && (
          <div className="mt-3 md:mt-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#7A7A7A]">Size</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {sizes.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  aria-pressed={size === s}
                  className={`flex h-9 min-w-9 items-center justify-center rounded-full border px-3 text-xs font-medium transition ${
                    size === s
                      ? "border-[#151515] bg-[#151515] text-[#FFFFFF]"
                      : "border-[#D4D4D4] hover:border-[#151515]"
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
            className="mt-4 flex h-12 w-full md:mt-6 items-center justify-center rounded-full bg-[#151515] text-sm font-medium text-[#FFFFFF] transition hover:bg-[#000000] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {soldOut ? "Sold out" : adding ? "Adding…" : "Add to cart"}
          </button>
        ) : (
          <Link
            href={item.href}
            className="mt-4 flex h-12 w-full md:mt-6 items-center justify-center rounded-full bg-[#151515] text-sm font-medium text-[#FFFFFF] transition hover:bg-[#000000]"
          >
            Shop the collection
          </Link>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-[#E5E5E5] pt-3.5 text-xs">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => onNavigate(index - 1)}
              disabled={index === 0}
              aria-label="Previous piece"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D4D4D4] transition hover:border-[#151515] disabled:opacity-30"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate(index + 1)}
              disabled={index >= count - 1}
              aria-label="Next piece"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D4D4D4] transition hover:border-[#151515] disabled:opacity-30"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <Link
            href={item.href}
            className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline"
          >
            View product page <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );

  return sheet ? createPortal(panel, document.body) : panel;
}

/**
 * The piece's photos (up to 4). Tapping one hangs it on the rail in place of the current
 * photo; tapping the one already hanging opens it full screen.
 */
function RailPhotos({
  name,
  images,
  active,
  onPick,
}: {
  name: string;
  images: string[];
  active: number;
  onPick?: (i: number) => void;
}) {
  const photos = images.filter(Boolean).slice(0, 4);
  const [open, setOpen] = useState<number | null>(null);
  if (photos.length < 2) return null;
  return (
    <>
      <div className="mt-3 grid grid-cols-4 gap-2 md:mt-4" role="tablist" aria-label={`${name} photos`}>
        {photos.map((src, i) => {
          const on = i === active;
          return (
            <button
              key={`${src}-${i}`}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => (on || !onPick ? setOpen(i) : onPick(i))}
              aria-label={on ? `Photo ${i + 1} of ${photos.length}, on the rail. Open full screen` : `Hang photo ${i + 1} of ${photos.length}`}
              className={`group relative aspect-[3/4] overflow-hidden rounded-lg bg-[#F2F2F2] transition-all duration-300 ${
                on ? "ring-2 ring-[#151515] ring-offset-2" : "opacity-60 ring-1 ring-black/5 hover:opacity-100"
              }`}
            >
              <Image src={src} alt="" fill sizes="96px" className="object-cover" />
              {on && (
                <span className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-[#151515] shadow-sm" aria-hidden>
                  <Maximize2 className="h-3 w-3" />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {open !== null && (
        <Lightbox images={photos.map((url) => ({ url }))} name={name} start={open} onClose={() => setOpen(null)} />
      )}
    </>
  );
}
