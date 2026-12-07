import { NextResponse } from "next/server";
import { razorpay } from "@/lib/config/razorpay.js";
import {
  OrderError,
  cancelOrder,
  currentUserId,
  getOrderView,
  recordRefund,
  restockOrder,
} from "@/lib/services/orderService";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const userId = currentUserId();
    if (!userId) return NextResponse.json({ message: "Not logged in" }, { status: 401 });

    const order = await getOrderView(params.id, userId);
    if (!order) return NextResponse.json({ message: "Order not found" }, { status: 404 });
    return NextResponse.json(order);
  } catch (error) {
    console.error("[orders:get]", error);
    return NextResponse.json({ message: "Error fetching order details" }, { status: 500 });
  }
}

export async function PUT(_req: Request, { params }: { params: { id: string } }) {
  try {
    const userId = currentUserId();
    if (!userId) return NextResponse.json({ message: "Not logged in" }, { status: 401 });

    const previous = await cancelOrder(params.id, userId);

    const wasPaid = previous.paymentStatus === "paid";
    if (wasPaid) {
      await restockOrder(previous);

      if (previous.razorpayPaymentId) {
        try {
          const refund: any = await razorpay.payments.refund(previous.razorpayPaymentId, {
            amount: Math.round((previous.totalAmount ?? previous.subtotal) * 100),
            notes: { orderId: String(previous._id) },
          });
          await recordRefund(previous._id, refund.id);
        } catch (refundError) {
          console.error("[orders:refund]", refundError);
          await recordRefund(previous._id, null);
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: wasPaid
        ? "Order cancelled. Your refund has been started and usually reaches you in 5–7 business days."
        : "Order cancelled.",
      order: await getOrderView(previous._id, userId),
    });
  } catch (error) {
    if (error instanceof OrderError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("[orders:cancel]", error);
    return NextResponse.json({ message: "Could not cancel the order" }, { status: 500 });
  }
}
