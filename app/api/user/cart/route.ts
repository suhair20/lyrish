import { NextResponse } from "next/server";
import { getCartView } from "@/lib/data/cart";
import { currentUserId } from "@/lib/services/orderService";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const userId = currentUserId();
    if (!userId) return NextResponse.json({ message: "Not logged in" }, { status: 401 });

    const cart = await getCartView(userId);
    if (!cart || !cart.products?.length) {
      return NextResponse.json({ message: "Cart is empty" }, { status: 404 });
    }
    return NextResponse.json(cart);
  } catch (error) {
    console.error("[cart]", error);
    return NextResponse.json({ message: "Something went wrong" }, { status: 500 });
  }
}
