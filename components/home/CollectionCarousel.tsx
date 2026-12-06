"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { Product } from "@/lib/types";

export default function CollectionCarousel({ products }: { products: Product[] }) {
  const [index, setIndex] = useState(0);
  const [photo, setPhoto] = useState(0);
  const total = products.length;
  if (total === 0) return null;

  const go = (next: number) => {
    setIndex(((next % total) + total) % total);
    setPhoto(0);
  };
  const current = products[index];
  const photos = (current.images ?? []).map((img) => img.url).filter(Boolean).slice(0, 4);
  const image = photos[photo] ?? photos[0];
  const arrowClass =
    "flex h-10 w-10 items-center justify-center border border-neutral-300 text-ink transition-colors hover:border-gold hover:text-gold sm:h-11 sm:w-11";

  return (
    <section id="collections" className="scroll-mt-24">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Curated looks</p>
          <h2 className="mt-2 font-display text-3xl font-medium leading-tight text-ink sm:text-5xl">
            The Lyrish edit
          </h2>
        </div>

        {total > 1 && (
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="mr-1 hidden text-xs font-semibold tabular-nums text-titanium-muted sm:inline">
              <span className="text-ink">{String(index + 1).padStart(2, "0")}</span>
              {" / "}
              {String(total).padStart(2, "0")}
            </span>
            <button onClick={() => go(index - 1)} aria-label="Previous look" className={arrowClass}>
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button onClick={() => go(index + 1)} aria-label="Next look" className={arrowClass}>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <div className="relative mt-8 grid gap-6 md:grid-cols-[1.15fr_0.85fr] md:items-stretch md:gap-10">
        <Link
          key={current._id}
          href={`/product/${current._id}`}
          className="relative block aspect-[4/5] overflow-hidden bg-petal-deep md:aspect-auto md:min-h-[480px]"
          aria-label={current.name}
        >
          {image && (
            <Image
              key={image}
              src={image}
              alt={current.name}
              fill
              sizes="(max-width: 768px) 100vw, 60vw"
              quality={90}
              className="animate-[fadeIn_0.4s_ease-out] object-cover transition-transform duration-700 hover:scale-[1.03]"
            />
          )}
        </Link>

        <div
          key={`${current._id}-copy`}
          className="flex flex-col justify-center animate-[fadeUp_0.55s_ease-out]"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
            Featured dress
          </p>
          <h3 className="mt-3 font-display text-3xl font-medium capitalize text-ink sm:text-4xl">
            {current.name}
          </h3>
          <p className="mt-4 text-sm leading-relaxed text-titanium-muted">
            A Lyrish silhouette made for evenings out and soft daylight moments.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <span className="text-xl font-semibold text-ink">
              ₹{current.price?.toLocaleString()}
            </span>
            <Link
              href={`/product/${current._id}`}
              className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold underline-offset-4 hover:underline"
            >
              View dress <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {photos.length > 1 && (
            <div className="mt-7 grid max-w-sm grid-cols-4 gap-2.5" role="tablist" aria-label={`${current.name} photos`}>
              {photos.map((src, i) => (
                <button
                  key={`${src}-${i}`}
                  type="button"
                  role="tab"
                  aria-selected={photo === i}
                  aria-label={`Photo ${i + 1} of ${photos.length}`}
                  onClick={() => setPhoto(i)}
                  className={`relative aspect-[3/4] overflow-hidden bg-petal-deep transition-all duration-300 ${
                    photo === i ? "ring-2 ring-gold ring-offset-2 ring-offset-transparent" : "opacity-60 hover:opacity-100"
                  }`}
                >
                  <Image src={src} alt="" fill sizes="90px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {total > 1 && (
        <div className="mt-8 flex max-w-md items-center gap-1.5">
          {products.map((p, i) => (
            <button
              key={p._id}
              onClick={() => go(i)}
              aria-label={`Show look ${i + 1}`}
              aria-current={i === index}
              className="group flex h-6 flex-1 items-center"
            >
              <span
                className={`h-0.5 w-full transition-colors ${
                  i === index ? "bg-gold" : "bg-neutral-300 group-hover:bg-neutral-400"
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
