import { changeCart } from "@/lib/data/cartActions";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return changeCart("add", String(body.productId ?? ""), Number(body.quantity ?? 1));
}
