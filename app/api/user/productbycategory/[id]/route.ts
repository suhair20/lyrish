import { NextResponse } from "next/server";
import { productsByCategory } from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    return NextResponse.json(await productsByCategory(params.id));
  } catch (error) {
    console.error("[products:category]", error);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
