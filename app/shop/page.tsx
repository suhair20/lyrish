"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { Home, ChevronRight, SlidersHorizontal } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useCart } from "@/context/CartContext";
import type { Product } from "@/lib/types";
import ProductCard from "@/components/ui/ProductCard";
import Reveal from "@/components/ui/Reveal";

type SortKey = "latest" | "price-asc" | "price-desc";

const PRICE_BANDS = [
  {
    id: "all",
    label: "All prices",
    hint: "Full collection",
    min: 0,
    max: Infinity,
    tone: "from-petal-soft to-white border-neutral-200 text-titanium-muted",
    active: "from-ink to-ink-deep border-ink text-white shadow-elevate",
  },
  {
    id: "under-1k",
    label: "Under ₹1,000",
    hint: "Easy everyday",
    min: 0,
    max: 999,
    tone: "from-petal-soft to-white border-neutral-200 text-titanium-muted",
    active: "from-sage to-[#4A6558] border-sage text-white shadow-elevate",
  },
  {
    id: "1k-2k",
    label: "₹1,000 – ₹1,999",
    hint: "Best value",
    min: 1000,
    max: 1999,
    tone: "from-petal-soft to-white border-neutral-200 text-titanium-muted",
    active: "from-gold to-gold-deep border-gold text-white shadow-glow-gold",
  },
  {
    id: "2k-5k",
    label: "₹2,000 – ₹4,999",
    hint: "Occasion ready",
    min: 2000,
    max: 4999,
    tone: "from-petal-soft to-white border-neutral-200 text-titanium-muted",
    active: "from-gold-soft to-gold border-gold-soft text-white shadow-glow-gold",
  },
  {
    id: "5k-plus",
    label: "₹5,000 & above",
    hint: "Statement pieces",
    min: 5000,
    max: Infinity,
    tone: "from-petal-soft to-white border-neutral-200 text-titanium-muted",
    active: "from-ink to-ink border-ink text-white shadow-elevate",
  },
] as const;

type PriceBandId = (typeof PRICE_BANDS)[number]["id"];

function AllProductsView() {
  const searchParams = useSearchParams();
  const query = searchParams.get("q")?.toLowerCase() ?? "";
  const categoryFilter = searchParams.get("category") ?? "";
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("latest");
  const [priceBand, setPriceBand] = useState<PriceBandId>("all");
  // Links like /shop?price=1k-2k (from the home page) open with that range chosen.
  const priceParam = searchParams.get("price");
  useEffect(() => {
    const match = PRICE_BANDS.find((b) => b.id === priceParam);
    if (match) setPriceBand(match.id);
  }, [priceParam]);
  const { addToCart } = useCart();

  useEffect(() => {
    apiFetch<Product[]>("/api/user/products?limit=50")
      .then((data) => setProducts(Array.isArray(data) ? data : []))
      .catch(() => setProducts([]))
      .finally(() => setIsLoading(false));
  }, []);

  const activeBand = PRICE_BANDS.find((b) => b.id === priceBand) ?? PRICE_BANDS[0];

  const visible = useMemo(() => {
    const filtered = products.filter((p) => {
      if (categoryFilter) {
        const catId = typeof p.category === "string" ? p.category : p.category?._id;
        if (catId !== categoryFilter) return false;
      }
      if (p.price < activeBand.min || p.price > activeBand.max) return false;
      if (!query) return true;
      return (
        p.name?.toLowerCase().includes(query) ||
        p.description?.toLowerCase().includes(query)
      );
    });

    const sorted = [...filtered];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    return sorted;
  }, [products, query, categoryFilter, sort, activeBand]);

  const handleAddToCart = async (product: Product) => {
    try {
      setAddingId(product._id);
      await addToCart(product._id, 1);
      toast.success("Added to bag");
    } catch {
      toast.error("Failed to add to cart");
    } finally {
      setAddingId(null);
    }
  };

  const sortOptions: { key: SortKey; label: string }[] = [
    { key: "latest", label: "Latest" },
    { key: "price-asc", label: "Price ↑" },
    { key: "price-desc", label: "Price ↓" },
  ];

  return (
    <div className="grain relative min-h-screen bg-obsidian">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_70%_100%_at_50%_0%,rgba(0,0,0,0.14),transparent_70%)]" />

      <main className="relative mx-auto max-w-[1400px] px-4 py-10 sm:px-6 lg:py-14">
        <nav className="mb-8 flex items-center gap-2.5 text-titanium-muted">
          <Link href="/" className="transition-colors hover:text-gold">
            <Home className="h-4 w-4" />
          </Link>
          <ChevronRight className="h-3.5 w-3.5 opacity-50" />
          <span className="text-[10px] uppercase tracking-luxe text-gold">
            All dresses
          </span>
        </nav>

        {query && (
          <h1 className="mb-6 font-display text-3xl font-medium text-ink sm:text-4xl">
            Results for <span className="text-gold">&ldquo;{query}&rdquo;</span>
          </h1>
        )}

        {!query && (
          <div className="mb-8">
            <p className="eyebrow">Browse</p>
            <h1 className="mt-2 font-display text-4xl font-medium text-ink sm:text-5xl">
              All dresses
            </h1>
          </div>
        )}

        <section className="mb-8">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-gold">
                Filter
              </p>
              <h2 className="mt-1 font-display text-2xl font-medium text-ink sm:text-3xl">
                Shop by price
              </h2>
            </div>
          </div>
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5 [&::-webkit-scrollbar]:hidden">
            {PRICE_BANDS.map((band) => {
              const on = priceBand === band.id;
              return (
                <button
                  key={band.id}
                  type="button"
                  onClick={() => setPriceBand(band.id)}
                  aria-pressed={on}
                  className={`relative min-w-[148px] shrink-0 overflow-hidden rounded-2xl border bg-gradient-to-br px-4 py-3.5 text-left transition-all duration-300 sm:min-w-0 ${
                    on ? band.active : `${band.tone} hover:brightness-110`
                  }`}
                >
                  <span
                    className={`pointer-events-none absolute -right-4 -top-4 h-16 w-16 rounded-full blur-2xl ${
                      on ? "bg-white/15" : "bg-white/5"
                    }`}
                  />
                  <span className="relative block text-[11px] font-bold uppercase tracking-[0.12em]">
                    {band.label}
                  </span>
                  <span className="relative mt-1 block text-[10px] opacity-70">{band.hint}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Sort bar */}
        <div className="mb-8 flex flex-wrap items-center gap-3">
          <p className="mr-auto w-full font-body text-sm text-titanium-muted sm:w-auto">
            {isLoading
              ? "Loading dresses…"
              : `${visible.length} dress${visible.length === 1 ? "" : "es"}`}
          </p>
          <span className="flex items-center gap-2 text-[10px] uppercase tracking-luxe text-titanium-muted">
            <SlidersHorizontal className="h-3.5 w-3.5 text-gold" />
            Sort
          </span>
          {sortOptions.map((option) => (
            <button
              key={option.key}
              onClick={() => setSort(option.key)}
              className={`rounded-xl border px-4 py-2 text-[11px] font-semibold uppercase tracking-wider transition-all duration-500 ease-liquid ${
                sort === option.key
                  ? "border-gold/50 bg-gold/10 text-gold"
                  : "border-slate-200 bg-surface text-titanium-muted hover:border-slate-300 hover:text-copper-light"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {isLoading
            ? Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="glass h-[380px] animate-pulse rounded-3xl"
                />
              ))
            : visible.map((product, i) => (
                <Reveal key={product._id} delay={(i % 4) * 70}>
                  <ProductCard
                    product={product}
                    adding={addingId === product._id}
                    onAdd={handleAddToCart}
                  />
                </Reveal>
              ))}
        </div>

        {!isLoading && visible.length === 0 && (
          <div className="glass hairline rounded-3xl px-8 py-20 text-center">
            <p className="font-display text-lg text-ink">No dresses found</p>
            <p className="mt-2 font-body text-sm text-titanium-muted">
              {query
                ? "Try a different search term."
                : "Publish dresses from the admin panel to see them here."}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export default function AllProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center bg-obsidian">
          <span className="loader !h-8 !w-8" />
        </div>
      }
    >
      <AllProductsView />
    </Suspense>
  );
}
