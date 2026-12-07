import { changeCart } from "@/lib/data/cartActions";

export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, { params }: { params: { productId: string } }) {
  return changeCart("remove", params.productId);
}
