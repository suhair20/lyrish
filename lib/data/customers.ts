import "server-only";
import crypto from "crypto";
import { isDocId, newId, query, sanity } from "@/lib/sanity";

/**
 * Customers and their saved addresses. One "user" document per email; its ID is derived
 * from the email, so signing in twice at once can never create two accounts.
 */

const USER_FIELDS = `_id, email, "isVerified": coalesce(isVerified, false), "isAdmin": 0,
  "is_blocked": coalesce(isBlocked, false), "wallet": coalesce(wallet, 0), "walletHistory": coalesce(walletHistory, [])`;

const userIdFor = (email: string) =>
  `user.${crypto.createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 32)}`;

export function findUserByEmail(email: string) {
  return query<any | null>(`*[_type == "user" && _id == $id][0]{ ${USER_FIELDS} }`, {
    id: userIdFor(email),
  });
}

export function findUserById(id: string) {
  if (!isDocId(id)) return Promise.resolve(null);
  return query<any | null>(`*[_type == "user" && _id == $id][0]{ ${USER_FIELDS} }`, { id });
}

/** Creates the account on first sign-in, and marks the email as verified. */
export async function upsertVerifiedUser(email: string) {
  const normal = email.trim().toLowerCase();
  const id = userIdFor(normal);
  await sanity()
    .transaction()
    .createIfNotExists({ _id: id, _type: "user", email: normal, isBlocked: false, wallet: 0 })
    .patch(id, (p) => p.set({ isVerified: true }))
    .commit();
  return findUserById(id);
}

/* ── Addresses ─────────────────────────────────────────────────────────── */

const ADDRESS_FIELDS = `_id, userId, fullName, phone, state, district, city, pincode, addressLine, "landmark": coalesce(landmark, "")`;

export function listAddresses(userId: string) {
  return query<any[]>(
    `*[_type == "address" && userId == $userId] | order(_createdAt desc){ ${ADDRESS_FIELDS} }`,
    { userId }
  );
}

export function getAddress(userId: string, id: string) {
  if (!isDocId(id)) return Promise.resolve(null);
  return query<any | null>(
    `*[_type == "address" && _id == $id && userId == $userId][0]{ ${ADDRESS_FIELDS} }`,
    { id, userId }
  );
}

export async function createAddress(userId: string, fields: Record<string, string>) {
  const doc = await sanity().create({ _id: newId("address"), _type: "address", userId, ...fields });
  return { _id: doc._id, userId, ...fields };
}
