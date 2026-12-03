"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import type { Product } from "@/lib/types";

const AUTOPLAY_MS = 4500;
const FALLBACK_HERO =
  "https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=1800&q=80";

export default function HeroSlider({
  products,
  loading,
}: {
  products: Product[];
  loading: boolean;
  addingId?: string | null;
  onAdd?: (product: Product) => void;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const total = products.length;

  const go = useCallback(
    (next: number) => {
      if (total === 0) return;
      setIndex(((next % total) + total) % total);
    },
    [total]
  );

  useEffect(() => {
    if (paused || total < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % total), AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [paused, total]);

  useEffect(() => {
    if (index >= total) setIndex(0);
  }, [index, total]);

  const active = products[index];
  const heroSrc = active?.images?.[0]?.url || FALLBACK_HERO;

  return (
    <section
      aria-label="Lyrish hero"
      className="relative isolate min-h-[88svh] w-full overflow-hidden bg-ink text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => (touchStartX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchStartX.current;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        touchStartX.current = null;
      }}
    >
      <div className="absolute inset-0">
        {!loading && (
          <Image
            key={heroSrc}
            src={heroSrc}
            alt={active?.name || "Lyrish ladies dresses"}
            fill
            priority
            sizes="100vw"
            quality={90}
            className="object-cover object-[center_20%] animate-ken-burns"
          />
        )}
        {loading && <div className="absolute inset-0 animate-pulse bg-neutral-800" />}
        <div className="absolute inset-0 bg-[linear-gradient(105deg,rgba(16,12,13,0.78)_0%,rgba(16,12,13,0.45)_42%,rgba(16,12,13,0.22)_100%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_80%,rgba(28,77,42,0.22),transparent_55%)]" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-[88svh] max-w-7xl flex-col justify-end px-5 pb-16 pt-28 sm:px-8 sm:pb-20 md:justify-center md:pb-24 md:pt-16">
        <div className="max-w-xl animate-soft-rise">
          <p className="font-display text-[clamp(3.5rem,12vw,7.5rem)] font-semibold leading-[0.9] tracking-[0.04em] text-white">
            Lyrish
          </p>
          <h1 className="mt-5 font-display text-3xl font-medium leading-tight text-white/95 sm:text-4xl md:text-5xl">
            Dresses that move with your day
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-white/75 sm:text-base">
            Soft silhouettes and occasion-ready looks for women who dress with intention.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/shop"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-gold px-7 text-[11px] font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-gold-soft"
            >
              Shop dresses <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#collections"
              className="inline-flex h-12 items-center rounded-full border border-white/35 px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:border-white hover:bg-white/10"
            >
              View collections
            </a>
          </div>
        </div>

        {total > 1 && (
          <div className="mt-12 flex items-center gap-3 md:absolute md:bottom-20 md:right-8 md:mt-0">
            {products.slice(0, 5).map((p, i) => (
              <button
                key={p._id}
                onClick={() => go(i)}
                aria-label={`Show look ${i + 1}`}
                aria-current={i === index}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? "w-10 bg-white" : "w-4 bg-white/35 hover:bg-white/60"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
