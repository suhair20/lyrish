import crypto from "crypto";
import { headers } from "next/headers";
import { getDoc, sanity } from "@/lib/sanity";

export function clientIp() {
  const h = headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0].trim() ||
    h.get("x-real-ip") ||
    "unknown"
  );
}

/** One private counter document per key ("ratelimit.<hash>"); the key itself (an IP or email) is not stored. */
const limitId = (key: string) =>
  `ratelimit.${crypto.createHash("sha256").update(key).digest("hex").slice(0, 32)}`;

/**
 * Fixed-window counter stored in Sanity. Returns the seconds to wait when the limit is
 * exceeded, or 0 when the request may proceed. Fails open so a database hiccup doesn't
 * lock everyone out.
 */
export async function rateLimit(key: string, limit: number, windowSec: number) {
  try {
    const id = limitId(key);
    const now = Date.now();
    const doc: any = await getDoc(id);
    const live = doc && new Date(doc.expiresAt).getTime() > now;

    let count: number;
    let expiresAt: number;
    if (live) {
      const updated: any = await sanity().patch(id).inc({ count: 1 }).commit();
      count = updated.count;
      expiresAt = new Date(updated.expiresAt).getTime();
    } else {
      expiresAt = now + windowSec * 1000;
      count = 1;
      await sanity().createOrReplace({
        _id: id,
        _type: "rateLimit",
        count,
        expiresAt: new Date(expiresAt).toISOString(),
      });
    }

    if (count <= limit) return 0;
    return Math.max(1, Math.ceil((expiresAt - now) / 1000));
  } catch (error) {
    console.error("[rateLimit]", error);
    return 0;
  }
}

export async function resetRateLimit(key: string) {
  try {
    await sanity().delete(limitId(key));
  } catch {
    // best effort
  }
}

export function tooManyRequests(retryAfter: number) {
  const minutes = Math.ceil(retryAfter / 60);
  return Response.json(
    {
      success: false,
      message: `Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}
