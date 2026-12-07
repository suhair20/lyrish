"use client";

import { useId } from "react";
import Image from "next/image";
import type { Product } from "@/lib/types";
import KurtiIllustration from "./KurtiIllustration";
import type { KurtiVariant } from "./kurtiData";

/** Flat backdrop behind the rail. Product photos are multiplied onto it so white studio backgrounds disappear. */
/** Rail backdrop; follows the colour theme (--c-stage in globals.css). */
export const STAGE_BG = "rgb(var(--c-stage))";

export type RailItem = {
  id: string;
  name: string;
  price?: number;
  mrp?: number;
  images: string[];
  /** Side each photo shows (parallel to `images`): back / left / right, or none (front, detail). */
  imageViews?: (string | null | undefined)[];
  /** Illustration colourway, used when the item has no photo. */
  variant: KurtiVariant;
  /** Extra hem length for the illustration, so the line-up isn't perfectly even. */
  drop: number;
  href: string;
  product?: Product;
};

export const formatPrice = (value?: number) =>
  typeof value === "number" ? `₹${value.toLocaleString("en-IN")}` : "";

/** Wooden hanger with a brass hook, in the same 200-unit-wide space as KurtiIllustration. */
export function Hanger({ className = "" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 200 60" className={`overflow-visible ${className}`} aria-hidden>
      <defs>
        <linearGradient id={`${uid}-hook`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F2E3C2" />
          <stop offset="55%" stopColor="#B8955A" />
          <stop offset="100%" stopColor="#7A5A2E" />
        </linearGradient>
        <linearGradient id={`${uid}-wood`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D9B47E" />
          <stop offset="55%" stopColor="#A9763F" />
          <stop offset="100%" stopColor="#7A4E24" />
        </linearGradient>
      </defs>
      <path
        d="M100 8C100-2 118-2 120 10C121 18 114 20 108 22"
        fill="none"
        stroke={`url(#${uid}-hook)`}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <line
        x1="100"
        y1="22"
        x2="100"
        y2="40"
        stroke={`url(#${uid}-hook)`}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path d="M28 48C36 38 164 38 172 48L158 58C100 48 42 58 42 58Z" fill={`url(#${uid}-wood)`} />
      <path
        d="M34 49C100 42 166 49 166 49"
        fill="none"
        stroke="#F4E2C4"
        strokeWidth="1.1"
        opacity="0.55"
      />
    </svg>
  );
}

export default function RailGarment({
  item,
  variant,
  imageIndex = 0,
  sizes = "200px",
  priority = false,
}: {
  item: RailItem;
  variant?: KurtiVariant;
  imageIndex?: number;
  sizes?: string;
  priority?: boolean;
}) {
  const src = item.images[imageIndex] ?? item.images[0];

  if (!src) {
    return (
      <KurtiIllustration
        variant={variant ?? item.variant}
        title={item.name}
        hemExtra={item.drop}
      />
    );
  }

  return (
    <div className="relative w-full" style={{ aspectRatio: "200 / 530" }}>
      <div
        className="absolute inset-x-[4%] bottom-0 top-[7.4%]"
        style={{ background: `var(--rail-card-bg, ${STAGE_BG})` }}
      >
        <Image
          src={src}
          alt={item.name}
          fill
          sizes={sizes}
          priority={priority}
          draggable={false}
          className="rail-photo object-contain object-top mix-blend-multiply"
        />
      </div>
      <Hanger className="absolute inset-x-0 top-0 w-full" />
    </div>
  );
}
