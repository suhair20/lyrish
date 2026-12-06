"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Product } from "@/lib/types";
import { PRICE_BANDS, inBand, type PriceBandKey } from "@/lib/priceBands";
import ProductCard from "@/components/ui/ProductCard";

const fmt = (n: number) => `₹${n.toLocaleString("en-IN")}`;

type Props = {
  /** Products already loaded on the page; the full catalogue is fetched to fill the bands. */
  products?: Product[];
  addingId?: string | null;
  onAdd?: (product: Product) => void;
};

/**
 * Shop by price: four price cards, each showing a fanned stack of what's inside and how many
 * pieces it holds. Picking one lays its pieces out below, ready to add to the bag.
 */
export default function ShopByPrice({ products = [], addingId = null, onAdd }: Props) {
  const [catalogue, setCatalogue] = useState<Product[]>([]);
  const [selected, setSelected] = useState<PriceBandKey | null>(null);

  useEffect(() => {
    apiFetch<Product[]>("/api/user/products?limit=50")
      .then((data) => setCatalogue(Array.isArray(data) ? data : []))
      .catch(() => setCatalogue([]));
  }, []);

  const all = useMemo(() => {
    const seen = new Map<string, Product>();
    for (const p of [...catalogue, ...products]) if (p?._id && !seen.has(p._id)) seen.set(p._id, p);
    return Array.from(seen.values()).filter((p) => typeof p.price === "number");
  }, [catalogue, products]);

  const bands = useMemo(
    () =>
      PRICE_BANDS.map((band) => {
        const items = all.filter((p) => inBand(p.price, band)).sort((a, b) => a.price - b.price);
        return { ...band, items, from: items[0]?.price };
      }),
    [all]
  );

  // Open on the fullest band once products arrive.
  useEffect(() => {
    if (selected || !all.length) return;
    const fullest = [...bands].sort((a, b) => b.items.length - a.items.length)[0];
    if (fullest?.items.length) setSelected(fullest.id);
  }, [bands, all.length, selected]);

  const current = bands.find((b) => b.id === selected) ?? null;

  if (!all.length) return null;

  return (
    <section id="shop-by-price" aria-labelledby="shop-by-price-title" className="scroll-mt-28">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-eyebrow">Shop by price</p>
          <h2 id="shop-by-price-title" className="mt-2 font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Something for every budget
          </h2>
          <p className="mt-2 max-w-md text-sm text-titanium-muted">Pick a price, see everything in it.</p>
        </div>
        <Link
          href="/shop"
          className="hidden shrink-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold underline-offset-[6px] hover:underline sm:inline-flex"
        >
          All prices <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Price cards */}
      <div
        role="tablist"
        aria-label="Price ranges"
        className="-mx-5 mt-8 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-4 sm:overflow-visible sm:p-0 [&::-webkit-scrollbar]:hidden"
      >
        {bands.map((band) => {
          const on = band.id === selected;
          const empty = band.items.length === 0;
          const fan = band.items.slice(0, 3);
          return (
            <button
              key={band.id}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls="shop-by-price-panel"
              disabled={empty}
              onClick={() => setSelected(band.id)}
              className={`group relative flex h-[232px] w-[68%] shrink-0 snap-start flex-col overflow-hidden rounded-3xl border p-5 text-left transition-all duration-500 sm:h-[260px] sm:w-auto ${
                on
                  ? "border-transparent bg-[rgb(var(--c-ink))] text-[rgb(var(--c-surface))] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)]"
                  : "border-line bg-surface text-ink hover:-translate-y-1 hover:border-ink/40 hover:shadow-[0_24px_50px_-30px_rgba(0,0,0,0.45)]"
              } disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0`}
            >
              <span className={`text-[10px] font-semibold uppercase tracking-[0.2em] ${on ? "opacity-60" : "text-titanium-muted"}`}>
                {band.hint}
              </span>
              <span className="mt-2 font-display text-[1.7rem] font-medium leading-none tracking-tight sm:text-3xl">{band.short}</span>
              <span className={`mt-2 text-xs ${on ? "opacity-75" : "text-titanium-muted"}`}>
                {empty ? "Coming soon" : `${band.items.length} ${band.items.length === 1 ? "piece" : "pieces"}${band.from ? ` · from ${fmt(band.from)}` : ""}`}
              </span>

              {/* Fanned stack of what's inside; spreads out on hover or when chosen */}
              <span aria-hidden className="pointer-events-none absolute -bottom-6 right-3 h-[132px] w-[150px] sm:h-[150px] sm:w-[170px]">
                {fan.map((p, i) => {
                  const mid = (fan.length - 1) / 2;
                  const k = i - mid;
                  return (
                    <span
                      key={p._id}
                      className={`absolute bottom-0 left-1/2 h-[118px] w-[86px] overflow-hidden rounded-xl bg-white shadow-[0_14px_30px_-14px_rgba(0,0,0,0.55)] ring-1 ring-black/5 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:h-[132px] sm:w-[96px] price-fan ${on ? "is-open" : ""}`}
                      style={
                        {
                          "--k": k,
                          zIndex: 10 - Math.abs(Math.round(k * 2)),
                          transform: `translateX(-50%) translateX(calc(var(--k) * var(--fan-x, 18px))) rotate(calc(var(--k) * var(--fan-r, 6deg)))`,
                          transformOrigin: "50% 120%",
                        } as React.CSSProperties
                      }
                    >
                      {p.images?.[0]?.url && (
                        <Image src={p.images[0].url} alt="" fill sizes="100px" className="object-cover" />
                      )}
                    </span>
                  );
                })}
              </span>

              <span
                className={`absolute bottom-5 left-5 flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                  on ? "border-transparent bg-[rgb(var(--c-surface))] text-[rgb(var(--c-ink))]" : "border-ink/15 text-ink group-hover:border-ink"
                }`}
              >
                <ArrowRight className="h-4 w-4" />
              </span>
            </button>
          );
        })}
      </div>

      {/* Pieces in the chosen range */}
      {current && current.items.length > 0 && (
        <div id="shop-by-price-panel" role="tabpanel" className="mt-10">
          <div className="flex items-baseline justify-between gap-4">
            <p className="font-display text-xl text-ink">
              {current.label} <span className="ml-2 text-sm text-titanium-muted">{current.items.length} pieces</span>
            </p>
            <Link
              href={`/shop?price=${current.id}`}
              className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold underline-offset-[6px] hover:underline"
            >
              See all <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div
            key={current.id}
            className="price-swap -mx-5 mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-3 pt-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-6 sm:overflow-visible sm:p-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden"
          >
            {current.items.slice(0, 8).map((product, i) => (
              <div
                key={product._id}
                className="w-[58%] shrink-0 snap-start sm:w-auto"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <ProductCard product={product} adding={addingId === product._id} onAdd={onAdd} />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
