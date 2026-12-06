import { NextResponse } from "next/server";
import Product from "@/lib/models/product.Model.js";
// Registers the schema used by .populate("category").
import "@/lib/models/CategoryModel.js";
import Look from "@/lib/models/LookModel.js";
import dbConnect from "@/lib/db";

export const dynamic = "force-dynamic";

const LIMITS = { hero: 5, collection: 8, spotlight: 3, deals: 10, new_arrivals: 10 } as const;
type Section = keyof typeof LIMITS;

const discount = (p: any) => (p.mrp && p.mrp > p.price ? (p.mrp - p.price) / p.mrp : 0);

export async function GET() {
  try {
    await dbConnect();
    const products: any[] = await Product.find({ is_active: { $ne: false } })
      .populate("category", "name")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    // Lookbook: active looks whose pinned products are still on sale.
    const looks = (
      await Look.find({ is_active: { $ne: false } })
        .sort({ order: 1, createdAt: 1 })
        .limit(12)
        .populate({ path: "pieces.product", match: { is_active: { $ne: false } } })
        .lean()
    )
      .map((look: any) => ({ ...look, pieces: (look.pieces ?? []).filter((p: any) => p.product) }))
      .filter((look: any) => look.pieces.length);

    const picked = (section: Section) =>
      products.filter((p) => p.homeSections?.includes(section)).slice(0, LIMITS[section]);

    const pick = (section: Section, fallback: () => any[]) => {
      const chosen = picked(section);
      return chosen.length ? chosen : fallback().slice(0, LIMITS[section]);
    };

    return NextResponse.json({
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
    });
  } catch (error) {
    console.error("[home]", error);
    return NextResponse.json({ message: "Could not load homepage" }, { status: 500 });
  }
}
