import { NextResponse } from "next/server";
import { getProduct } from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const product = await getProduct(params.id);
    if (!product) return NextResponse.json({ message: "Product not found" }, { status: 404 });
    return NextResponse.json(product);
  } catch (error) {
    console.error("[product]", error);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
