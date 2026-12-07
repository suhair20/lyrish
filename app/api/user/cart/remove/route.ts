import { changeCart } from "@/lib/data/cartActions";

export const dynamic = "force-dynamic";

/** DELETE /api/user/cart/remove?productId=… */
export async function DELETE(req: Request) {
  return changeCart("remove", new URL(req.url).searchParams.get("productId") ?? "");
}
