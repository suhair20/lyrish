"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import toast from "react-hot-toast";
import { ArrowUpRight, X } from "lucide-react";
import { useCart } from "@/context/CartContext";
import type { Product } from "@/lib/types";

const DEFAULT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const price = (n?: number) => (typeof n === "number" ? `₹${n.toLocaleString("en-IN")}` : "");

/** Bottom sheet for buying the piece a lookbook pin points at. */
export default function ShopSheet({ product, onClose }: { product: Product; onClose: () => void }) {
  const { addToCart } = useCart();
  const [leaving, setLeaving] = useState(false);
  const [size, setSize] = useState<string | null>(null);
  const [colorIdx, setColorIdx] = useState(0);
  const [adding, setAdding] = useState(false);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const colors = product.colors ?? [];
  const sizes = product.sizes?.length ? product.sizes : DEFAULT_SIZES;
  const soldOut = product.stock === 0;
  const photos = (product.images ?? []).map((img) => img.url).filter(Boolean).slice(0, 4);
  const [photo, setPhoto] = useState(0);
  const image = photos[photo] ?? photos[0];

  const close = useCallback(() => {
    setLeaving(true);
    window.setTimeout(onClose, 280);
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [close]);

  const handleAdd = async () => {
    if (sizes.length && !size) {
      toast.error("Please choose a size");
      return;
    }
    try {
      setAdding(true);
      await addToCart(product._id, 1);
      toast.success("Added to bag");
      close();
    } catch (err: any) {
      toast.error(err?.message || "Failed to add to bag");
    } finally {
      setAdding(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label={product.name}>
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={close}
        className={`absolute inset-0 bg-scrim/40 backdrop-blur-[2px] ${leaving ? "rail-detail-out" : "rail-detail-in"}`}
      />
      <div
        className={`absolute inset-x-0 bottom-0 mx-auto max-w-md rounded-t-[28px] bg-white px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-20px_60px_-20px_rgba(18,36,26,0.35)] sm:bottom-6 sm:rounded-[28px] ${
          leaving ? "lookbook-sheet-out" : "lookbook-sheet-in"
        }`}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-neutral-200" />

        <div className="mt-4 flex items-start gap-3">
          <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-petal">
            {image && <Image src={image} alt="" fill sizes="64px" className="object-cover" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg leading-tight text-ink">{product.name}</p>
            <p className="mt-1 flex items-baseline gap-2 text-sm text-ink">
              {price(product.price)}
              {product.mrp && product.mrp > product.price && (
                <span className="text-xs text-titanium-muted line-through">{price(product.mrp)}</span>
              )}
            </p>
            <Link
              href={`/product/${product._id}`}
              className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-titanium-muted underline-offset-4 hover:text-ink hover:underline"
            >
              View product page <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full text-ink transition hover:bg-petal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {photos.length > 1 && (
          <div className="mt-4 grid grid-cols-4 gap-2" role="tablist" aria-label={`${product.name} photos`}>
            {photos.map((src, i) => (
              <button
                key={`${src}-${i}`}
                type="button"
                role="tab"
                aria-selected={photo === i}
                aria-label={`Photo ${i + 1} of ${photos.length}`}
                onClick={() => setPhoto(i)}
                className={`relative aspect-[3/4] overflow-hidden rounded-xl bg-petal transition-all duration-300 ${
                  photo === i ? "ring-2 ring-ink ring-offset-2" : "opacity-70 hover:opacity-100"
                }`}
              >
                <Image src={src} alt="" fill sizes="96px" className="object-cover" />
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 border-t border-neutral-100 pt-4">
          {colors.length > 0 && (
            <>
              <p className="text-xs text-titanium-muted">
                Colour: <span className="text-ink">{colors[colorIdx]?.name}</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-2.5">
                {colors.map((c, i) => (
                  <button
                    key={`${c.name}-${i}`}
                    type="button"
                    onClick={() => setColorIdx(i)}
                    aria-label={c.name}
                    aria-pressed={colorIdx === i}
                    className={`h-7 w-7 rounded-full ring-offset-2 transition ${
                      colorIdx === i ? "ring-2 ring-ink" : "ring-1 ring-black/10"
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </>
          )}

          <p className={`text-xs text-titanium-muted ${colors.length ? "mt-4" : ""}`}>Size</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {sizes.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSize(s)}
                aria-pressed={size === s}
                className={`flex h-9 min-w-9 items-center justify-center rounded-full border px-2.5 text-[11px] font-medium transition ${
                  size === s ? "border-ink bg-ink text-white" : "border-neutral-300 text-ink hover:border-ink"
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            disabled={adding || soldOut}
            className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-ink text-[11px] font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
          >
            {soldOut ? "Sold out" : adding ? "Adding…" : "Add to bag"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
