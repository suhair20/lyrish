import { NextResponse } from "next/server";
import { listCategories } from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // Show listed categories; if none are listed, fall back to all.
    const listed = await listCategories({ listedOnly: true });
    return NextResponse.json(listed.length ? listed : await listCategories());
  } catch (error) {
    console.error("[categories]", error);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
