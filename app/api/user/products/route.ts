import { NextResponse } from "next/server";
import { listProducts } from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const limit = Number(new URL(req.url).searchParams.get("limit")) || 50;
    return NextResponse.json(await listProducts(limit));
  } catch (error) {
    console.error("[products]", error);
    return NextResponse.json({ message: "Could not load products" }, { status: 500 });
  }
}
