"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import { Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { playAddToBag } from "@/lib/addToBag";
import type { Look, Product } from "@/lib/types";

const price = (n?: number) => (typeof n === "number" ? `₹${n.toLocaleString("en-IN")}` : "");
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

type Entry = { product: Product; pinned: boolean; pin?: number };

/**
 * The pieces of a look in focus, laid out beside the model. On opening, every card flies out
 * of the model's photo into its place; "+" drops one piece in the bag, "Add the look" drops
 * them all into one bag together.
 */
export default function LookBoard({
  look,
  suggestions,
  origin,
  mobile,
  onShop,
}: {
  look: Look;
  /** Other products to complete the look when it has few pinned pieces. */
  suggestions: Product[];
  /** The model's photo, where the cards fly out from. */
  origin: () => DOMRect | null;
  mobile: boolean;
  onShop: (product: Product) => void;
}) {
  const { addToCart } = useCart();
  const [busy, setBusy] = useState<string | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const imgRefs = useRef<(HTMLDivElement | null)[]>([]);

  const max = 6;
  const pinnedIds = new Set(look.pieces.map((p) => p.product._id));
  const entries: Entry[] = [
    ...look.pieces.map((p, i) => ({ product: p.product, pinned: true, pin: i + 1 })),
    ...suggestions
      .filter((p) => !pinnedIds.has(p._id) && p.images?.[0]?.url)
      .slice(0, Math.max(0, max - look.pieces.length))
      .map((product) => ({ product, pinned: false })),
  ];
  const total = entries.reduce((sum, e) => sum + (e.product.price ?? 0), 0);

  // Fly every card out of the model.
  useLayoutEffect(() => {
    const from = origin();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cardRefs.current.forEach((card, i) => {
      if (!card) return;
      const r = card.getBoundingClientRect();
      const dx = from ? from.left + from.width / 2 - (r.left + r.width / 2) : 0;
      const dy = from ? from.top + from.height * 0.45 - (r.top + r.height / 2) : 0;
      card.animate(
        calm
          ? [{ opacity: 0, transform: "scale(0.94)" }, { opacity: 1, transform: "none" }]
          : [
              { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(0.2) rotate(${i % 2 ? 8 : -8}deg)` },
              { opacity: 1, offset: 0.35 },
              { opacity: 1, transform: "none" },
            ],
        { duration: calm ? 320 : 820, delay: (calm ? 120 : 280) + i * (calm ? 50 : 90), easing: EASE, fill: "backwards" }
      );
    });
    // Only when a look opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look._id]);

  const rectOf = (i: number) => imgRefs.current[i]?.getBoundingClientRect();
  // The photo already on screen (same, already-loaded URL), so the flying copy shows at once.
  const imageOf = (p: Product, i: number) =>
    imgRefs.current[i]?.querySelector("img")?.currentSrc || p.images?.[0]?.url;

  const addOne = async (entry: Entry, i: number) => {
    try {
      setBusy(entry.product._id);
      await addToCart(entry.product._id, 1, { image: imageOf(entry.product, i), from: rectOf(i) });
      toast.success(`${entry.product.name} added`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to add to bag");
    } finally {
      setBusy(null);
    }
  };

  const addAll = async () => {
    const wanted = entries.filter((e) => e.product.stock !== 0);
    if (!wanted.length) return;
    // Capture where the cards are before anything moves.
    const items = wanted.map((e) => {
      const i = entries.indexOf(e);
      return { image: imageOf(e.product, i), from: rectOf(i) };
    });
    try {
      setBusy("all");
      for (const e of wanted) await addToCart(e.product._id, 1, false);
      playAddToBag({ items });
      toast.success(`${wanted.length} pieces added to bag`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to add the look");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className={
        mobile
          ? "absolute inset-x-0 bottom-9 z-[75]"
          : "absolute bottom-14 right-[4%] top-16 z-[75] flex w-[48%] max-w-[700px] flex-col lg:right-[5%]"
      }
    >
      <div className={`flex items-center justify-between gap-3 ${mobile ? "px-5" : ""}`}>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-titanium-muted">
          {look.pieces.length > 1 ? "Shop the look" : "Complete the look"} · {entries.length} pieces
        </p>
        <button
          type="button"
          onClick={addAll}
          disabled={busy !== null}
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-[#151515] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FFFFFF] shadow-lg transition hover:bg-[#000000] active:scale-[0.97] disabled:opacity-60"
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          {busy === "all" ? "Adding…" : `Add the look · ${price(total)}`}
        </button>
      </div>

      <div
        className={
          mobile
            ? "mt-3 flex snap-x gap-2.5 overflow-x-auto scroll-px-5 px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            : "mt-4 grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-3 overflow-y-auto pb-2 [scrollbar-width:thin] xl:grid-cols-3"
        }
      >
        {entries.map((entry, i) => {
          const p = entry.product;
          const soldOut = p.stock === 0;
          return (
            <div
              key={p._id}
              ref={(n) => {
                cardRefs.current[i] = n;
              }}
              className={`group relative overflow-hidden rounded-2xl bg-[#FFFFFF] text-[#151515] shadow-[0_18px_40px_-24px_rgba(0,0,0,0.5)] ring-1 ring-black/5 ${
                mobile ? "w-[132px] shrink-0 snap-start" : ""
              }`}
            >
              <button type="button" onClick={() => onShop(p)} className="block w-full text-left" aria-label={`${p.name}, ${price(p.price)}`}>
                <div
                  ref={(n) => {
                    imgRefs.current[i] = n;
                  }}
                  className={`relative w-full overflow-hidden bg-[#F4F2EE] ${mobile ? "aspect-[4/5]" : "aspect-[1/1.02]"}`}
                >
                  {p.images?.[0]?.url && (
                    <Image
                      src={p.images[0].url}
                      alt=""
                      fill
                      sizes={mobile ? "132px" : "220px"}
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  )}
                  {entry.pin && (
                    <span className="absolute left-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#FFFFFF] text-[10px] font-semibold shadow">
                      {entry.pin}
                    </span>
                  )}
                  {!entry.pinned && (
                    <span className="absolute left-2 top-2 rounded-full bg-[#FFFFFF]/90 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] shadow">
                      Pairs well
                    </span>
                  )}
                </div>
                <div className="px-2.5 pb-2.5 pr-11 pt-2">
                  <p className="truncate text-[12px] font-medium">{p.name}</p>
                  <p className="mt-0.5 text-[12px] text-[#6B6B6B]">{soldOut ? "Sold out" : price(p.price)}</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => addOne(entry, i)}
                disabled={busy !== null || soldOut}
                aria-label={`Add ${p.name} to bag`}
                className="absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#151515] text-[#FFFFFF] transition hover:bg-[#000000] active:scale-90 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
