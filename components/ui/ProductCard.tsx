"use client";

import Link from "next/link";
import Image from "next/image";
import { Star, ShoppingBag } from "lucide-react";
import type { Product } from "@/lib/types";

export function discountPercent(product: Product) {
  if (!product.mrp || product.mrp <= product.price) return 0;
  return Math.round(((product.mrp - product.price) / product.mrp) * 100);
}

export default function ProductCard({
  product,
  adding = false,
  onAdd,
}: {
  product: Product;
  adding?: boolean;
  onAdd?: (product: Product) => void;
}) {
  const image = product.images?.[0]?.url;
  const soldOut = product.stock === 0;
  const lowStock = !soldOut && product.stock > 0 && product.stock <= 5;
  const discount = discountPercent(product);

  return (
    <article className="group flex h-full flex-col">
      <Link
        href={`/product/${product._id}`}
        className="relative block aspect-[3/4] overflow-hidden bg-petal-deep"
      >
        {image ? (
          <Image
            src={image}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px"
            className="object-cover transition-transform duration-700 ease-liquid group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-neutral-400">
            No image
          </div>
        )}

        {discount > 0 && !soldOut && (
          <span className="absolute left-3 top-3 bg-ink px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
            {discount}% off
          </span>
        )}
        {soldOut && (
          <span className="absolute left-3 top-3 bg-scrim/75 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
            Sold out
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col pt-3">
        <Link href={`/product/${product._id}`}>
          <h3 className="font-display text-lg font-medium leading-snug text-ink transition-colors hover:text-gold sm:text-xl">
            {product.name}
          </h3>
        </Link>

        {product.rating ? (
          <div className="mt-1.5 flex items-center gap-1.5 text-xs">
            <span className="flex items-center gap-0.5 font-semibold text-ink">
              {product.rating.toFixed(1)}
              <Star className="h-3 w-3 fill-current text-gold" />
            </span>
            {product.numReviews ? (
              <span className="text-titanium-muted">
                ({product.numReviews.toLocaleString()})
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-base font-semibold text-ink sm:text-lg">
            ₹{product.price?.toLocaleString()}
          </span>
          {discount > 0 && (
            <>
              <span className="text-sm text-titanium-muted line-through">
                ₹{product.mrp?.toLocaleString()}
              </span>
              <span className="text-sm font-medium text-sage">{discount}% off</span>
            </>
          )}
        </div>

        {lowStock && (
          <p className="mt-1 text-xs font-medium text-orange-600">
            Only {product.stock} left
          </p>
        )}

        {onAdd && (
          <div className="mt-auto pt-3">
            <button
              onClick={() => onAdd(product)}
              disabled={adding || soldOut}
              className="btn-metal flex h-10 w-full items-center justify-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ShoppingBag className="h-4 w-4" />
              {adding ? "Adding…" : soldOut ? "Sold out" : "Add to bag"}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
