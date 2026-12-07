import crypto from "crypto";
import { cookies } from "next/headers";
import Jwt from "@/lib/services/jwt.js";
import { PRODUCT_FIELDS } from "@/lib/data/catalog";
import { getCartLines, saveCartLines } from "@/lib/data/cart";
import { createAddress, getAddress } from "@/lib/data/customers";
import { isDocId, newId, newKey, query, sanity } from "@/lib/sanity";

export const MAX_QTY_PER_ITEM = 10;

export class OrderError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** Returns the logged-in user's id, or null when there is no valid session. */
export function currentUserId(): string | null {
  const token = cookies().get("token")?.value;
  if (!token) return null;
  try {
    const decoded = Jwt.verifyToken(token) as unknown as { id?: string };
    return decoded?.id && isDocId(String(decoded.id)) ? String(decoded.id) : null;
  } catch {
    return null;
  }
}

export type AddressInput = {
  fullName?: string;
  phone?: string;
  state?: string;
  district?: string;
  city?: string;
  pincode?: string;
  addressLine?: string;
  landmark?: string;
};

const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function validateAddress(input: AddressInput) {
  const address = {
    fullName: clean(input.fullName),
    phone: clean(input.phone).replace(/\s|-/g, "").replace(/^\+?91/, ""),
    state: clean(input.state) || "Kerala",
    district: clean(input.district),
    city: clean(input.city),
    pincode: clean(input.pincode),
    addressLine: clean(input.addressLine),
    landmark: clean(input.landmark),
  };

  if (address.fullName.length < 2) throw new OrderError("Enter the full name");
  if (!/^[6-9]\d{9}$/.test(address.phone)) throw new OrderError("Enter a valid 10-digit mobile number");
  if (!/^\d{6}$/.test(address.pincode)) throw new OrderError("Enter a valid 6-digit pincode");
  if (address.addressLine.length < 5) throw new OrderError("Enter the full address");
  if (!address.city) throw new OrderError("Enter the city");
  if (!address.district) throw new OrderError("Enter the district");

  return address;
}

/** Resolves the delivery address from a saved address id (owned by the user) or a new address. */
export async function resolveAddress(
  userId: string,
  body: { addressId?: string; address?: AddressInput }
) {
  if (body.addressId) {
    const saved = await getAddress(userId, String(body.addressId));
    if (!saved) throw new OrderError("Address not found", 404);
    return validateAddress(saved);
  }
  if (body.address) {
    const address = validateAddress(body.address);
    await createAddress(userId, address);
    return address;
  }
  throw new OrderError("Choose a delivery address");
}

export const DELIVERY_FEE = 0;

/** Builds order lines from the user's cart using current prices and stock. */
export async function buildOrderFromCart(userId: string) {
  const lines = await getCartLines(userId);
  if (!lines.length) throw new OrderError("Your bag is empty");

  const products = await query<any[]>(
    `*[_type == "product" && _id in $ids]{ _id, name, price, stock, "is_active": coalesce(isActive, true) }`,
    { ids: lines.map((l) => l.productId) }
  );
  const byId = new Map(products.map((p) => [p._id, p]));

  const items = lines.map((line) => {
    const product = byId.get(line.productId);
    const quantity = Number(line.quantity);
    if (!product || product.is_active === false) {
      throw new OrderError("An item in your bag is no longer available. Please remove it and try again.");
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY_PER_ITEM) {
      throw new OrderError(`Invalid quantity for ${product.name}`);
    }
    if ((product.stock ?? 0) < quantity) {
      throw new OrderError(
        product.stock > 0
          ? `Only ${product.stock} left of ${product.name}. Please update your bag.`
          : `${product.name} is out of stock. Please remove it from your bag.`
      );
    }
    return {
      productId: product._id as string,
      quantity,
      price: product.price as number,
      totalPrice: product.price * quantity,
      productStatus: "pending",
    };
  });

  const subtotal = items.reduce((sum, i) => sum + i.totalPrice, 0);
  return { items, subtotal, deliveryFee: DELIVERY_FEE, totalAmount: subtotal + DELIVERY_FEE };
}

export function signaturesMatch(expectedHex: string, receivedHex: string) {
  const a = Buffer.from(expectedHex, "utf8");
  const b = Buffer.from(String(receivedHex || ""), "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function hmacHex(secret: string, payload: string) {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

/* ── Orders in Sanity ─────────────────────────────────────────────────── */

type RawOrder = {
  _id: string;
  _rev: string;
  userId: string;
  orderStatus: string;
  paymentStatus: string;
  razorpayPaymentId?: string;
  totalAmount?: number;
  subtotal: number;
  products: { _key: string; productId: string; quantity: number; productStatus?: string }[];
};

const RAW_FIELDS = `_id, _rev, userId, orderStatus, paymentStatus, razorpayPaymentId, totalAmount, subtotal,
  "products": products[]{ _key, "productId": productId._ref, quantity, productStatus }`;

/** The order as the store shows it, each line with its product filled in. */
const VIEW_FIELDS = `
  _id, "user": userId, delivery_address, payment, razorpayOrderId, razorpayPaymentId, paymentStatus,
  razorpayRefundId, deliveryFee, totalAmount, subtotal, orderStatus, orderDate,
  "statusHistory": coalesce(statusHistory, [])[]{ status, at, note },
  "products": products[]{ "_id": _key, quantity, price, totalPrice, productStatus, cancelReason, returnReason,
    "productId": productId->{ ${PRODUCT_FIELDS} } },
  "createdAt": _createdAt, "updatedAt": _updatedAt`;

const historyEntry = (status: string, note?: string) => ({
  _key: newKey(),
  status,
  at: new Date().toISOString(),
  ...(note ? { note } : {}),
});

export async function createOrder(input: {
  userId: string;
  deliveryAddress: Record<string, string>;
  razorpayOrderId: string;
  items: Awaited<ReturnType<typeof buildOrderFromCart>>["items"];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
}) {
  const now = new Date().toISOString();
  return sanity().create({
    _id: newId("order"),
    _type: "order",
    userId: input.userId,
    delivery_address: input.deliveryAddress,
    payment: "Razorpay",
    razorpayOrderId: input.razorpayOrderId,
    paymentStatus: "pending",
    orderStatus: "pending",
    orderDate: now,
    subtotal: input.subtotal,
    deliveryFee: input.deliveryFee,
    totalAmount: input.totalAmount,
    statusHistory: [historyEntry("pending", "Awaiting payment")],
    products: input.items.map((i) => ({
      _key: newKey(),
      productId: { _type: "reference", _ref: i.productId, _weak: true },
      quantity: i.quantity,
      price: i.price,
      totalPrice: i.totalPrice,
      productStatus: i.productStatus,
    })),
  });
}

/** Orders the customer can see (not abandoned checkouts), newest first. */
export function listOrders(userId: string) {
  return query<any[]>(
    `*[_type == "order" && userId == $userId && !(orderStatus in ["pending", "payment_failed"])] | order(_createdAt desc){ ${VIEW_FIELDS} }`,
    { userId }
  );
}

export function getOrderView(id: string, userId?: string) {
  if (!isDocId(id)) return Promise.resolve(null);
  return query<any | null>(
    `*[_type == "order" && _id == $id ${userId ? "&& userId == $userId" : ""}][0]{ ${VIEW_FIELDS} }`,
    { id, userId: userId ?? null }
  );
}

export function findRawOrder(filter: { id?: string; razorpayOrderId?: string; userId?: string }) {
  const where = [
    `_type == "order"`,
    filter.id ? `_id == $id` : "",
    filter.razorpayOrderId ? `razorpayOrderId == $razorpayOrderId` : "",
    filter.userId ? `userId == $userId` : "",
  ].filter(Boolean);
  if (filter.id && !isDocId(filter.id)) return Promise.resolve(null);
  return query<RawOrder | null>(`*[${where.join(" && ")}][0]{ ${RAW_FIELDS} }`, {
    id: filter.id ?? null,
    razorpayOrderId: filter.razorpayOrderId ?? null,
    userId: filter.userId ?? null,
  });
}

const isConflict = (err: any) => err?.statusCode === 409 || /revision/i.test(String(err?.message));

/**
 * Marks a pending order as paid exactly once, then decrements stock and removes the
 * purchased items from the cart. Safe to call repeatedly (verify + webhook): the update
 * only applies to the revision that was read, so a second caller loses the race.
 */
export async function finalizePaidOrder(razorpayOrderId: string, razorpayPaymentId: string) {
  const order = await findRawOrder({ razorpayOrderId });
  if (!order) return null;
  if (order.paymentStatus === "paid" || !["pending", "payment_failed"].includes(order.orderStatus)) {
    return order;
  }

  try {
    await sanity()
      .patch(order._id)
      .ifRevisionId(order._rev)
      .set({
        paymentStatus: "paid",
        orderStatus: "placed",
        razorpayPaymentId,
        ...Object.fromEntries(order.products.map((p) => [`products[_key=="${p._key}"].productStatus`, "placed"])),
      })
      .setIfMissing({ statusHistory: [] })
      .append("statusHistory", [historyEntry("placed", "Payment received")])
      .commit();
  } catch (err) {
    if (isConflict(err)) return findRawOrder({ razorpayOrderId });
    throw err;
  }

  for (const item of order.products) {
    try {
      const updated: any = await sanity().patch(item.productId).dec({ stock: item.quantity }).commit();
      if ((updated?.stock ?? 0) < 0) {
        await sanity().patch(item.productId).set({ stock: 0 }).commit();
        console.warn(`[orders] Stock ran out for ${item.productId} on paid order ${order._id}`);
      }
    } catch (err) {
      console.error(`[orders] Could not update stock for ${item.productId}`, err);
    }
  }

  const purchased = new Set(order.products.map((p) => p.productId));
  const lines = await getCartLines(order.userId);
  await saveCartLines(order.userId, lines.filter((l) => !purchased.has(l.productId)));

  return { ...order, paymentStatus: "paid", orderStatus: "placed" };
}

export async function markPaymentFailed(razorpayOrderId: string, reason?: string) {
  const order = await findRawOrder({ razorpayOrderId });
  if (!order || order.paymentStatus !== "pending") return;
  try {
    await sanity()
      .patch(order._id)
      .ifRevisionId(order._rev)
      .set({ paymentStatus: "failed", orderStatus: "payment_failed" })
      .setIfMissing({ statusHistory: [] })
      .append("statusHistory", [historyEntry("payment_failed", reason)])
      .commit();
  } catch (err) {
    if (!isConflict(err)) throw err;
  }
}

export async function restockOrder(order: Pick<RawOrder, "products">) {
  for (const item of order.products) {
    try {
      await sanity().patch(item.productId).setIfMissing({ stock: 0 }).inc({ stock: item.quantity }).commit();
    } catch (err) {
      console.error(`[orders] Could not restock ${item.productId}`, err);
    }
  }
}

const CANCELLABLE = ["pending", "placed", "payment_failed"];

/**
 * Cancels the customer's order if it has not shipped. Returns the order as it was before,
 * or throws an OrderError explaining why it can't be cancelled.
 */
export async function cancelOrder(id: string, userId: string) {
  const order = await findRawOrder({ id, userId });
  if (!order) throw new OrderError("Order not found", 404);
  if (!CANCELLABLE.includes(order.orderStatus)) {
    throw new OrderError(`This order can't be cancelled because it is ${order.orderStatus}.`);
  }
  try {
    await sanity()
      .patch(order._id)
      .ifRevisionId(order._rev)
      .set({
        orderStatus: "cancelled",
        ...Object.fromEntries(order.products.map((p) => [`products[_key=="${p._key}"].productStatus`, "cancelled"])),
      })
      .setIfMissing({ statusHistory: [] })
      .append("statusHistory", [historyEntry("cancelled", "Cancelled by customer")])
      .commit();
  } catch (err) {
    if (isConflict(err)) throw new OrderError("The order just changed. Please refresh and try again.", 409);
    throw err;
  }
  return order;
}

export async function recordRefund(orderId: string, refundId: string | null) {
  const patch = sanity().patch(orderId);
  if (refundId) {
    patch
      .set({ paymentStatus: "refunded", razorpayRefundId: refundId })
      .setIfMissing({ statusHistory: [] })
      .append("statusHistory", [historyEntry("refunded", `Refund ${refundId}`)]);
  } else {
    patch.set({ paymentStatus: "refund_failed" });
  }
  await patch.commit();
}
