"use client";

import { useCallback, useRef, useState } from "react";
import Image from "next/image";

type Props = {
  images: string[];
  alt: string;
  sizes: string;
  imgClassName?: string;
  /** Most photos to show (default 4). */
  max?: number;
};

/**
 * A product card's photos. With a mouse, moving across the card flips through them (left
 * quarter = photo 1, next quarter = photo 2, ...). On touch screens, swipe sideways. Bars
 * along the bottom show which photo is in view. Fills its (relative) parent.
 */
export default function CardImages({ images, alt, sizes, imgClassName = "object-cover", max = 4 }: Props) {
  const list = images.filter(Boolean).slice(0, max);
  const n = list.length;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [index, setIndex] = useState(0);

  const show = useCallback((i: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: "auto" });
    setIndex(i);
  }, []);

  if (!n) {
    return <div className="flex h-full items-center justify-center text-sm text-neutral-400">No image</div>;
  }

  return (
    <div
      className="absolute inset-0"
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || n < 2) return;
        const r = e.currentTarget.getBoundingClientRect();
        const i = Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * n)));
        if (i !== index) show(i);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse" && index !== 0) show(0);
      }}
    >
      <div
        ref={trackRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.clientWidth) setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="hide-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {list.map((src, i) => (
          <div key={`${src}-${i}`} className="relative h-full w-full shrink-0 snap-center">
            <Image src={src} alt={i === 0 ? alt : `${alt}, view ${i + 1}`} fill draggable={false} sizes={sizes} className={imgClassName} />
          </div>
        ))}
      </div>

      {n > 1 && (
        <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex gap-1" aria-hidden>
          {list.map((_, i) => (
            <span
              key={i}
              className={`h-[3px] flex-1 rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-colors duration-200 ${
                i === index ? "bg-white" : "bg-white/45"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
