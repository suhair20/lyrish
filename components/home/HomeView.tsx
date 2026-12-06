"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { ArrowRight, ShieldCheck, ShoppingBag, PackageSearch, Heart } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Product, Category, Look } from "@/lib/types";
import { useCart } from "@/context/CartContext";
import ProductCard from "@/components/ui/ProductCard";
import CategoryBrowser from "@/components/home/CategoryBrowser";
import CollectionCarousel from "@/components/home/CollectionCarousel";
import SpotlightBento from "@/components/home/SpotlightBento";
import HangingCollection from "@/components/home/HangingCollection";
import Lookbook from "@/components/home/Lookbook";

const TRUST = [
  { icon: Heart, title: "Thoughtful fits", text: "Cut for real bodies, real days" },
  { icon: ShoppingBag, title: "Shop freely", text: "Sign in only when you check out" },
  { icon: PackageSearch, title: "Track every order", text: "Live status in My orders" },
  { icon: ShieldCheck, title: "Secure payments", text: "Pay safely with Razorpay" },
];

function SectionHeader({
  title,
  subtitle,
  href,
}: {
  title: string;
  subtitle?: string;
  href?: string;
}) {
  return (
    <div className="mb-10">
      <h2 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
        {title}
      </h2>
      {subtitle && <p className="mt-2 max-w-md text-sm text-titanium-muted">{subtitle}</p>}
      {href && (
        <Link
          href={href}
          className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold underline-offset-4 hover:underline"
        >
          View all <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}

type HomeSections = {
  hero: Product[];
  collection: Product[];
  spotlight: Product[];
  deals: Product[];
  newArrivals: Product[];
  looks: Look[];
};

const EMPTY_HOME: HomeSections = {
  hero: [],
  collection: [],
  spotlight: [],
  deals: [],
  newArrivals: [],
  looks: [],
};

function ProductRail({ children }: { children: React.ReactNode }) {
  return (
    <div className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-3 pt-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-6 sm:overflow-visible sm:p-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
      {children}
    </div>
  );
}

const railItem = "w-[58%] shrink-0 snap-start sm:w-auto";

function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <ProductRail>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={railItem}>
          <div className="aspect-[3/4] animate-pulse bg-petal-deep" />
          <div className="mt-3 space-y-2">
            <div className="h-5 w-3/4 animate-pulse bg-petal-deep" />
            <div className="h-4 w-1/3 animate-pulse bg-petal-deep" />
          </div>
        </div>
      ))}
    </ProductRail>
  );
}

export default function HomeView() {
  const [home, setHome] = useState<HomeSections>(EMPTY_HOME);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState<string | null>(null);
  const { addToCart } = useCart();

  useEffect(() => {
    Promise.all([
      apiFetch<HomeSections>("/api/user/home"),
      apiFetch<Category[]>("/api/user/categories"),
    ])
      .then(([homeData, categoriesData]) => {
        setHome({ ...EMPTY_HOME, ...homeData });
        setCategories(Array.isArray(categoriesData) ? categoriesData : []);
      })
      .catch((err) => console.error("Failed to fetch data:", err))
      .finally(() => setLoading(false));
  }, []);

  const handleAddToCart = async (product: Product) => {
    try {
      setAddingId(product._id);
      await addToCart(product._id, 1);
      toast.success("Added to bag");
    } catch (err: any) {
      toast.error(err?.message || "Failed to add to bag");
    } finally {
      setAddingId(null);
    }
  };

  const { collection, spotlight, deals, newArrivals } = home;

  return (
    <div>
      <HangingCollection hero products={collection} loading={loading} />

      <Lookbook looks={home.looks} products={collection} />

      <div className="mx-auto max-w-7xl space-y-16 px-5 pb-16 pt-12 sm:space-y-24 sm:px-8 sm:pt-20">
        <CollectionCarousel products={collection} />

        <CategoryBrowser categories={categories} />

        <SpotlightBento products={spotlight} addingId={addingId} onAdd={handleAddToCart} />

        {deals.length > 0 && (
          <section id="deals" className="scroll-mt-40">
            <SectionHeader
              title="Seasonal offers"
              subtitle="Limited pieces at softer prices."
              href="/shop"
            />
            <ProductRail>
              {deals.map((product) => (
                <div key={product._id} className={railItem}>
                  <ProductCard
                    product={product}
                    adding={addingId === product._id}
                    onAdd={handleAddToCart}
                  />
                </div>
              ))}
            </ProductRail>
          </section>
        )}

        <section id="new-arrivals" className="scroll-mt-28">
          <SectionHeader
            title="New arrivals"
            subtitle="Fresh cuts and fabrics just in."
            href="/shop"
          />
          {loading ? (
            <ProductGridSkeleton />
          ) : newArrivals.length === 0 ? (
            <div className="border border-neutral-200 bg-surface px-6 py-14 text-center text-sm text-titanium-muted">
              No dresses yet. Add some from the admin panel.
            </div>
          ) : (
            <ProductRail>
              {newArrivals.map((product) => (
                <div key={product._id} className={railItem}>
                  <ProductCard
                    product={product}
                    adding={addingId === product._id}
                    onAdd={handleAddToCart}
                  />
                </div>
              ))}
            </ProductRail>
          )}
        </section>

        <section>
          <SectionHeader title="Why Lyrish" subtitle="Fashion shopping, kept simple." />
          <div className="grid grid-cols-1 gap-6 min-[420px]:grid-cols-2 lg:grid-cols-4">
            {TRUST.map(({ icon: Icon, title, text }) => (
              <div key={title} className="edge-glow border-t border-gold/30 pt-5">
                <Icon className="h-5 w-5 text-gold" strokeWidth={1.5} />
                <p className="mt-4 font-display text-xl text-ink">{title}</p>
                <p className="mt-1 text-sm text-titanium-muted">{text}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
