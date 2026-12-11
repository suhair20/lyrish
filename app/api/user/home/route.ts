import { NextResponse } from "next/server";
import { listLooks, listProducts } from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

/** How many products each homepage section shows. "collection" is the hanging rail. */
const LIMITS = { hero: 5, collection: 20, spotlight: 3, deals: 10, new_arrivals: 10 } as const;
type Section = keyof typeof LIMITS;

const discount = (p: any) => (p.mrp && p.mrp > p.price ? (p.mrp - p.price) / p.mrp : 0);

export async function GET() {
  try {
    const [products, looks] = await Promise.all([listProducts(200), listLooks(12)]);

    // Products ticked for a section in the admin; with none ticked, a sensible default.
    const picked = (section: Section) =>
      products.filter((p) => p.homeSections?.includes(section)).slice(0, LIMITS[section]);

    const pick = (section: Section, fallback: () => any[]) => {
      const chosen = picked(section);
      return chosen.length ? chosen : fallback().slice(0, LIMITS[section]);
    };

    const body = {
      hero: pick("hero", () => products),
      collection: pick("collection", () => products),
      spotlight: pick("spotlight", () =>
        products.filter((p) => p.stock !== 0).sort((a, b) => b.price - a.price)
      ),
      deals: pick("deals", () =>
        products
          .filter((p) => discount(p) > 0 && p.stock !== 0)
          .sort((a, b) => discount(b) - discount(a))
      ),
      newArrivals: pick("new_arrivals", () => products),
      looks,
    };
    // Vercel's network keeps a copy for 30s (and serves it while refreshing, for up to 5 min),
    // so most visitors get the homepage at once; admin changes show within about 30s.
    return NextResponse.json(body, {
      headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=300" },
    });
  } catch (error) {
    console.error("[home]", error);
    return NextResponse.json({ message: "Could not load homepage" }, { status: 500 });
  }
}
