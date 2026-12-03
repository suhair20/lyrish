"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ShoppingBag } from "lucide-react";
import type { Product } from "@/lib/types";
import Reveal from "@/components/ui/Reveal";

type Props = {
  products: Product[];
  addingId: string | null;
  onAdd: (product: Product) => void;
};

const img = (p?: Product) => p?.images?.[0]?.url;
const price = (p: Product) => `₹${p.price?.toLocaleString()}`;

function FeatureTile({ product, addingId, onAdd }: { product: Product } & Omit<Props, "products">) {
  const soldOut = product.stock === 0;
  return (
    <div className="group relative isolate flex min-h-[440px] flex-col overflow-hidden bg-ink text-white sm:col-span-2 lg:col-span-2 lg:row-span-2 lg:min-h-0">
      {img(product) && (
        <Image
          src={img(product)!}
          alt={product.name}
          fill
          sizes="(max-width: 1024px) 100vw, 50vw"
          quality={90}
          className="object-cover opacity-70 transition-transform duration-700 group-hover:scale-[1.03]"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-transparent" />

      <div className="relative z-10 mt-auto flex flex-col gap-4 p-6 sm:p-8">
        <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-gold-soft">
          Look of the week
        </p>
        <Link href={`/product/${product._id}`}>
          <h3 className="font-display text-3xl font-medium capitalize sm:text-4xl">
            {product.name}
          </h3>
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-xl font-semibold text-white">{price(product)}</p>
          <button
            onClick={() => onAdd(product)}
            disabled={soldOut || addingId === product._id}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-gold px-5 text-[11px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-gold-soft disabled:opacity-50"
          >
            <ShoppingBag className="h-4 w-4" />
            {addingId === product._id ? "Adding…" : soldOut ? "Sold out" : "Add to bag"}
          </button>
        </div>
      </div>
    </div>
  );
}

function WideTile({ product, index }: { product: Product; index: number }) {
  return (
    <Link
      href={`/product/${product._id}`}
      className="group relative flex min-h-[220px] items-stretch overflow-hidden bg-petal-soft sm:col-span-2"
    >
      <div className="relative z-10 flex flex-1 flex-col justify-center p-6">
        <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-titanium-muted">
          {String(index).padStart(2, "0")} · Trending
        </p>
        <h3 className="mt-2 line-clamp-2 font-display text-2xl font-medium capitalize text-ink sm:text-3xl">
          {product.name}
        </h3>
        <p className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-gold">
          {price(product)}
          <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </p>
      </div>
      <div className="relative w-[42%] min-w-[140px]">
        {img(product) && (
          <Image
            src={img(product)!}
            alt={product.name}
            fill
            sizes="220px"
            className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
          />
        )}
      </div>
    </Link>
  );
}

function SmallTile({ product, index }: { product: Product; index: number }) {
  return (
    <Link
      href={`/product/${product._id}`}
      className="group relative flex min-h-[220px] flex-col overflow-hidden bg-petal-soft"
    >
      <div className="relative min-h-[140px] flex-1">
        {img(product) && (
          <Image
            src={img(product)!}
            alt={product.name}
            fill
            sizes="220px"
            className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
          />
        )}
      </div>
      <div className="p-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-titanium-muted">
          {String(index).padStart(2, "0")}
        </p>
        <p className="mt-1 line-clamp-1 font-display text-lg text-ink">{product.name}</p>
        <p className="text-sm font-semibold text-gold">{price(product)}</p>
      </div>
    </Link>
  );
}

function ExploreTile() {
  return (
    <Link
      href="/shop"
      className="group relative flex min-h-[220px] flex-col justify-between overflow-hidden bg-sage p-5 text-white"
    >
      <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/70">
        Full collection
      </p>
      <div>
        <p className="font-display text-3xl font-medium leading-[0.95]">
          Explore
          <br />
          every dress
        </p>
        <span className="mt-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-sage transition-transform group-hover:rotate-45">
          <ArrowUpRight className="h-5 w-5" />
        </span>
      </div>
    </Link>
  );
}

export default function SpotlightBento({ products, addingId, onAdd }: Props) {
  if (products.length === 0) return null;
  const [feature, wide, small] = products;

  return (
    <section id="spotlight" className="scroll-mt-28">
      <div className="mb-8">
        <p className="eyebrow">Handpicked</p>
        <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
          In the spotlight
        </h2>
      </div>

      <Reveal className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:h-[560px] lg:grid-cols-4 lg:grid-rows-2">
        <FeatureTile product={feature} addingId={addingId} onAdd={onAdd} />
        {wide && <WideTile product={wide} index={2} />}
        <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:gap-4 lg:col-span-2">
          {small ? <SmallTile product={small} index={3} /> : <div />}
          <ExploreTile />
        </div>
      </Reveal>
    </section>
  );
}
