import "server-only";
import { NextResponse } from "next/server";
import { getProduct } from "@/lib/data/catalog";
import { cartLine, getCartLines, getCartView, saveCartLines } from "@/lib/data/cart";
import { currentUserId, MAX_QTY_PER_ITEM } from "@/lib/services/orderService";
import { isDocId } from "@/lib/sanity";

/** Shared by the cart routes: add, set quantity, remove. Each answers with the updated cart. */
export async function changeCart(
  action: "add" | "set" | "remove",
  productId: string,
  quantity = 1
) {
  try {
    const userId = currentUserId();
    if (!userId) return NextResponse.json({ message: "Not logged in" }, { status: 401 });
    if (!isDocId(productId) || (action !== "remove" && (!Number.isInteger(quantity) || quantity < 1))) {
      return NextResponse.json({ message: "Invalid product or quantity" }, { status: 400 });
    }

    const lines = await getCartLines(userId);
    const line = lines.find((l) => l.productId === productId);

    if (action === "remove") {
      await saveCartLines(userId, lines.filter((l) => l.productId !== productId));
      return NextResponse.json((await getCartView(userId)) ?? { products: [], cartTotal: 0 });
    }

    if (action === "set" && !line) {
      return NextResponse.json({ message: "Product not in cart" }, { status: 404 });
    }

    const product = await getProduct(productId);
    if (!product || product.is_active === false) {
      return NextResponse.json({ message: "Product not found" }, { status: 404 });
    }

    const nextQty = action === "add" ? (line?.quantity ?? 0) + quantity : quantity;
    const cap = Math.min(MAX_QTY_PER_ITEM, product.stock ?? 0);
    if (cap < 1) return NextResponse.json({ message: "This item is out of stock" }, { status: 400 });
    if (nextQty > cap) {
      return NextResponse.json(
        {
          message:
            action === "add" ? `You can add up to ${cap} of this item.` : `Only ${cap} available for this item.`,
        },
        { status: 400 }
      );
    }

    const next = line
      ? lines.map((l) =>
          l.productId === productId
            ? { ...l, quantity: nextQty, price: product.price, totalPrice: nextQty * product.price }
            : l
        )
      : [...lines, cartLine(productId, nextQty, product.price)];
    await saveCartLines(userId, next);
    return NextResponse.json(await getCartView(userId));
  } catch (error) {
    console.error(`[cart:${action}]`, error);
    return NextResponse.json({ message: "Something went wrong" }, { status: 500 });
  }
}
