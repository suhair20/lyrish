import { NextResponse } from "next/server";
import { razorpay } from "@/lib/config/razorpay.js";
import {
  OrderError,
  buildOrderFromCart,
  createOrder,
  currentUserId,
  listOrders,
  resolveAddress,
} from "@/lib/services/orderService";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const userId = currentUserId();
    if (!userId) return NextResponse.json({ message: "Not logged in" }, { status: 401 });
    return NextResponse.json(await listOrders(userId));
  } catch (error) {
    console.error("[orders:list]", error);
    return NextResponse.json({ message: "Error fetching orders" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const userId = currentUserId();
    if (!userId) return NextResponse.json({ message: "Please sign in to check out" }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const deliveryAddress = await resolveAddress(userId, body);
    const { items, subtotal, deliveryFee, totalAmount } = await buildOrderFromCart(userId);

    const rzpOrder = await razorpay.orders.create({
      amount: Math.round(totalAmount * 100),
      currency: "INR",
      receipt: `lyrish_${Date.now()}`,
      notes: { userId },
    });

    const order = await createOrder({
      userId,
      deliveryAddress,
      razorpayOrderId: rzpOrder.id,
      items,
      subtotal,
      deliveryFee,
      totalAmount,
    });

    return NextResponse.json(
      {
        success: true,
        orderId: order._id,
        razorpayOrderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof OrderError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("[orders:create]", error);
    return NextResponse.json({ message: "Could not start checkout. Please try again." }, { status: 500 });
  }
}
