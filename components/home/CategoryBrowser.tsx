"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronRight, LayoutGrid } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Category, Product } from "@/lib/types";
import { categoryIcon } from "@/components/Header";

export default function CategoryBrowser({ categories }: { categories: Category[] }) {
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [catProducts, setCatProducts] = useState<Record<string, Product[]>>({});

  useEffect(() => {
    if (!activeCat && categories[0]) setActiveCat(categories[0]._id);
  }, [categories, activeCat]);

  useEffect(() => {
    if (!activeCat || catProducts[activeCat]) return;
    apiFetch<Product[]>(`/api/user/productbycategory/${activeCat}`)
      .then((data) =>
        setCatProducts((prev) => ({
          ...prev,
          [activeCat]: Array.isArray(data) ? data.slice(0, 4) : [],
        }))
      )
      .catch(() => setCatProducts((prev) => ({ ...prev, [activeCat]: [] })));
  }, [activeCat, catProducts]);

  if (categories.length === 0) return null;

  const activeCategory = categories.find((c) => c._id === activeCat);
  const previewProducts = activeCat ? catProducts[activeCat] : undefined;

  return (
    <section>
      <div className="mb-10">
        <h2 className="flex items-center gap-2 font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
          <LayoutGrid className="h-5 w-5 text-gold" />
          Shop by mood
        </h2>
        <Link
          href="/shop"
          className="mt-3 inline-block text-[11px] font-semibold uppercase tracking-[0.2em] text-gold underline-offset-4 hover:underline"
        >
          Shop all dresses →
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-[240px_1fr] md:gap-10">
        <div className="hide-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-2 md:mx-0 md:block md:overflow-visible md:px-0 md:pb-0">
          <ul className="flex gap-2 md:block md:space-y-1">
            {categories.map((cat) => {
              const Icon = categoryIcon(cat.name);
              const active = cat._id === activeCat;
              return (
                <li key={cat._id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveCat(cat._id)}
                    onMouseEnter={() => setActiveCat(cat._id)}
                    aria-pressed={active}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-sm transition-colors md:px-3 ${
                      active
                        ? "bg-ink font-medium text-white"
                        : "bg-petal-soft text-ink hover:bg-petal-deep"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {cat.name}
                    </span>
                    <ChevronRight className="hidden h-4 w-4 opacity-50 md:block" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <div className="mb-5 flex items-center justify-between">
            <h3 className="font-display text-2xl text-ink">{activeCategory?.name}</h3>
            {activeCategory && (
              <Link
                href={`/shop/${activeCategory._id}`}
                className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold hover:text-gold-deep"
              >
                View all →
              </Link>
            )}
          </div>

          {!previewProducts ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="aspect-[3/4] animate-pulse bg-petal-deep" />
              ))}
            </div>
          ) : previewProducts.length === 0 ? (
            <p className="py-10 text-sm text-titanium-muted">No dresses in this category yet.</p>
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {previewProducts.map((p) => (
                <Link key={p._id} href={`/product/${p._id}`} className="group block">
                  <div className="relative aspect-[3/4] overflow-hidden bg-petal-deep">
                    {p.images?.[0]?.url && (
                      <Image
                        src={p.images[0].url}
                        alt={p.name}
                        fill
                        sizes="(max-width: 768px) 45vw, 200px"
                        className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                      />
                    )}
                  </div>
                  <p className="mt-2 line-clamp-1 font-display text-lg text-ink">{p.name}</p>
                  <p className="mt-0.5 text-sm font-semibold text-ink">
                    ₹{p.price.toLocaleString()}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
