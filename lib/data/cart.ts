import "server-only";
import { newKey, query, sanity } from "@/lib/sanity";

/**
 * One cart document per customer ("cart.<userId>"). Lines point at products with weak
 * references, so deleting a product in the admin never fails because someone's bag holds it.
 */

export type CartLine = { _key: string; productId: string; quantity: number; price: number; totalPrice: number };

const cartId = (userId: string) => `cart.${userId}`;
const productRef = (id: string) => ({ _type: "reference", _ref: id, _weak: true });

/** The cart as the store shows it: each line with its product filled in. */
export function getCartView(userId: string) {
  return query<any | null>(
    `*[_type == "cart" && _id == $id][0]{
      _id,
      "user": userId,
      "products": coalesce(products, [])[]{
        "_id": _key, quantity, price, totalPrice,
        "productId": productId->{ _id, name, price, mrp, stock, sizes, colors,
          "images": images[]{ "url": coalesce(asset->url, url) }[defined(url)] }
      }[defined(productId)],
      "cartTotal": coalesce(cartTotal, 0)
    }`,
    { id: cartId(userId) }
  );
}

/** Plain lines (product IDs, not products), for editing. */
export async function getCartLines(userId: string): Promise<CartLine[]> {
  const doc = await query<any | null>(
    `*[_type == "cart" && _id == $id][0]{ "lines": coalesce(products, [])[]{ _key, "productId": productId._ref, quantity, price, totalPrice } }`,
    { id: cartId(userId) }
  );
  return doc?.lines ?? [];
}

/** Saves the lines (removing the cart when it is empty). */
export async function saveCartLines(userId: string, lines: CartLine[]) {
  const id = cartId(userId);
  if (!lines.length) {
    await sanity().delete(id).catch(() => {});
    return;
  }
  await sanity().createOrReplace({
    _id: id,
    _type: "cart",
    userId,
    products: lines.map((l) => ({
      _key: l._key || newKey(),
      productId: productRef(l.productId),
      quantity: l.quantity,
      price: l.price,
      totalPrice: l.totalPrice,
    })),
    cartTotal: lines.reduce((s, l) => s + (l.totalPrice || 0), 0),
  });
}

export const cartLine = (productId: string, quantity: number, price: number): CartLine => ({
  _key: newKey(),
  productId,
  quantity,
  price,
  totalPrice: quantity * price,
});
