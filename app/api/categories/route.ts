import { NextResponse } from "next/server";
import { listCategories } from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await listCategories());
  } catch (error) {
    console.error("[categories]", error);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
