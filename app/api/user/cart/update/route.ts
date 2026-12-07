import { changeCart } from "@/lib/data/cartActions";

export const dynamic = "force-dynamic";

export async function PUT(req: Request) {
  const body = await req.json().catch(() => ({}));
  return changeCart("set", String(body.productId ?? ""), Number(body.quantity));
}
