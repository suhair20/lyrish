"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import type { ProductImage } from "@/lib/types";

type Props = {
  images: ProductImage[];
  name: string;
  /** Overlay on the main image, e.g. a "Sold out" badge. */
  badge?: React.ReactNode;
};

/** Swipeable track of slides that reports which slide is in view. */
function useSnapTrack(count: number) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [index, setIndex] = useState(0);

  const onScroll = useCallback(() => {
    const el = ref.current;
    if (!el || !el.clientWidth) return;
    setIndex(Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / el.clientWidth))));
  }, [count]);

  const goTo = useCallback(
    (i: number, smooth = true) => {
      const el = ref.current;
      if (!el) return;
      const next = (i + count) % count;
      el.scrollTo({ left: next * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
      setIndex(next);
    },
    [count]
  );

  return { ref, index, onScroll, goTo };
}

const arrowBtn =
  "absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface/85 text-ink shadow-md ring-1 ring-black/5 backdrop-blur transition hover:bg-surface";

/**
 * Product photos: a large main image with a thumbnail for every photo (beside it on desktop,
 * underneath on phones). Swipe or use the arrows to browse; tap the photo to view it full screen.
 */
export default function ProductGallery({ images, name, badge }: Props) {
  const count = images.length;
  const main = useSnapTrack(count);
  const [zoomed, setZoomed] = useState(false);

  if (!count) {
    return (
      <div className="flex aspect-[3/4] w-full items-center justify-center bg-petal-deep text-[10px] uppercase tracking-luxe text-titanium-muted">
        No image available
      </div>
    );
  }

  const thumbs = (orientation: "row" | "column") => (
    <div
      className={
        orientation === "column"
          ? "hidden w-[84px] shrink-0 flex-col gap-3 p-1 lg:flex"
          : "hide-scrollbar mt-2 flex gap-2.5 overflow-x-auto p-1 lg:hidden"
      }
      role="tablist"
      aria-label="Product photos"
    >
      {images.map((img, i) => (
        <button
          key={`${img.url}-${i}`}
          type="button"
          role="tab"
          aria-selected={main.index === i}
          aria-label={`Photo ${i + 1} of ${count}`}
          onClick={() => main.goTo(i)}
          className={`relative aspect-[3/4] shrink-0 overflow-hidden rounded-lg bg-petal-deep transition-all duration-300 ${
            orientation === "column" ? "w-full" : "w-[22%] max-w-[84px]"
          } ${main.index === i ? "ring-2 ring-gold ring-offset-2 ring-offset-transparent" : "opacity-60 hover:opacity-100"}`}
        >
          <Image src={img.url} alt="" fill sizes="84px" className="object-cover" />
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex gap-4">
      {count > 1 && thumbs("column")}

      <div className="min-w-0 flex-1">
        <div className="group relative overflow-hidden rounded-2xl bg-petal-deep">
          <div
            ref={main.ref}
            onScroll={main.onScroll}
            className="hide-scrollbar flex aspect-[3/4] snap-x snap-mandatory overflow-x-auto scroll-smooth"
            aria-roledescription="carousel"
            aria-label={`${name} photos`}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") main.goTo(main.index + 1);
              if (e.key === "ArrowLeft") main.goTo(main.index - 1);
            }}
          >
            {images.map((img, i) => (
              <button
                key={`${img.url}-${i}`}
                type="button"
                onClick={() => setZoomed(true)}
                aria-label={`View photo ${i + 1} full screen`}
                className="relative h-full w-full shrink-0 snap-center cursor-zoom-in"
              >
                <Image
                  src={img.url}
                  alt={i === 0 ? name : `${name}, view ${i + 1}`}
                  fill
                  sizes="(max-width: 1024px) 92vw, 520px"
                  priority={i === 0}
                  quality={90}
                  className="object-cover"
                />
              </button>
            ))}
          </div>

          {badge}

          {count > 1 && (
            <>
              <button
                type="button"
                onClick={() => main.goTo(main.index - 1)}
                aria-label="Previous photo"
                className={`${arrowBtn} left-3 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-lg:hidden`}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => main.goTo(main.index + 1)}
                aria-label="Next photo"
                className={`${arrowBtn} right-3 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-lg:hidden`}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
              <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-scrim/55 px-2.5 py-1 text-[11px] font-medium tabular-nums text-white backdrop-blur-sm">
                {main.index + 1} / {count}
              </span>
              {/* Dots on phones */}
              <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center gap-1.5 lg:hidden">
                {images.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full bg-white shadow transition-all duration-300 ${main.index === i ? "w-5" : "w-1.5 opacity-60"}`}
                  />
                ))}
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => setZoomed(true)}
            aria-label="View full screen"
            className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-surface/85 text-ink shadow-md ring-1 ring-black/5 backdrop-blur transition hover:bg-surface"
          >
            <Expand className="h-4 w-4" />
          </button>
        </div>

        {count > 1 && thumbs("row")}
      </div>

      {zoomed && (
        <Lightbox
          images={images}
          name={name}
          start={main.index}
          onClose={(last) => {
            setZoomed(false);
            main.goTo(last, false);
          }}
        />
      )}
    </div>
  );
}

/** Full-screen photo viewer (also used by the homepage rail card). */
export function Lightbox({
  images,
  name,
  start,
  onClose,
}: {
  images: ProductImage[];
  name: string;
  start: number;
  onClose: (lastIndex: number) => void;
}) {
  const count = images.length;
  const track = useSnapTrack(count);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const indexRef = useRef(start);
  indexRef.current = track.index;

  useEffect(() => {
    track.goTo(start, false);
    closeRef.current?.focus({ preventScroll: true });
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Capture phase, so Escape closes only this viewer and not whatever opened it.
    const onKey = (e: KeyboardEvent) => {
      if (!["Escape", "ArrowRight", "ArrowLeft"].includes(e.key)) return;
      e.stopImmediatePropagation();
      if (e.key === "Escape") onClose(indexRef.current);
      if (e.key === "ArrowRight") track.goTo(indexRef.current + 1);
      if (e.key === "ArrowLeft") track.goTo(indexRef.current - 1);
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[400] flex flex-col bg-scrim text-white" role="dialog" aria-modal="true" aria-label={`${name} photos`}>
      <div className="flex items-center justify-between px-4 py-3 sm:px-6">
        <span className="text-xs font-medium tabular-nums tracking-[0.2em]">
          {track.index + 1} / {count}
        </span>
        <button
          ref={closeRef}
          type="button"
          onClick={() => onClose(track.index)}
          aria-label="Close"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        <div ref={track.ref} onScroll={track.onScroll} className="hide-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto">
          {images.map((img, i) => (
            <div key={`${img.url}-${i}`} className="relative h-full w-full shrink-0 snap-center">
              <Image src={img.url} alt={`${name}, view ${i + 1}`} fill sizes="100vw" quality={95} className="object-contain" />
            </div>
          ))}
        </div>
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => track.goTo(track.index - 1)}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20 max-sm:hidden"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={() => track.goTo(track.index + 1)}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20 max-sm:hidden"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="flex justify-center gap-2.5 px-4 py-4">
          {images.map((img, i) => (
            <button
              key={`${img.url}-${i}`}
              type="button"
              onClick={() => track.goTo(i)}
              aria-label={`Photo ${i + 1}`}
              className={`relative h-16 w-12 overflow-hidden rounded-md transition ${track.index === i ? "ring-2 ring-white" : "opacity-50 hover:opacity-90"}`}
            >
              <Image src={img.url} alt="" fill sizes="48px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body
  );
}
