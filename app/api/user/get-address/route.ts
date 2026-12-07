import { NextResponse } from "next/server";
import { createAddress, listAddresses } from "@/lib/data/customers";
import { OrderError, currentUserId, validateAddress } from "@/lib/services/orderService";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const userId = currentUserId();
    if (!userId) return NextResponse.json({ message: "Not logged in" }, { status: 401 });
    return NextResponse.json({ success: true, addresses: await listAddresses(userId) });
  } catch (err) {
    console.error("[address:list]", err);
    return NextResponse.json({ success: false, message: "Could not load addresses" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const userId = currentUserId();
    if (!userId) return NextResponse.json({ message: "Not logged in" }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const fields = validateAddress({ ...body, district: body.district || body.city });
    const address = await createAddress(userId, fields);
    return NextResponse.json({ success: true, message: "Address saved successfully", address });
  } catch (err) {
    if (err instanceof OrderError) {
      return NextResponse.json({ success: false, message: err.message }, { status: err.status });
    }
    console.error("[address:create]", err);
    return NextResponse.json({ success: false, message: "Could not save address" }, { status: 500 });
  }
}
