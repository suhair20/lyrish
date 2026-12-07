import "server-only";
import crypto from "crypto";
import dns from "node:dns";
import { createClient, type SanityClient } from "@sanity/client";

/**
 * Sanity is Lyrish's database (shared with lyrish-admin). Server-only: the token and
 * project ID never reach the browser. Make the dataset Private in sanity.io/manage;
 * every read here uses the token, so the store keeps working.
 *
 * Customer data (users, carts, orders, addresses, OTP codes) lives in documents whose
 * IDs contain a dot ("user.…", "order.…"), which Sanity never serves without a token,
 * even if the dataset were made public by mistake.
 */

// Prefer IPv4: IPv6 routes on some Windows networks time out reaching Sanity.
try {
  dns.setDefaultResultOrder("ipv4first");
} catch {}

const projectId = () => process.env.SANITY_PROJECT_ID?.trim() || "";
const dataset = () => process.env.SANITY_DATASET?.trim() || "production";
const API_VERSION = "2024-01-01";

let cached: SanityClient | null = null;

/** Lazy, so `next build` does not fail where the env vars are not set. */
export function sanity(): SanityClient {
  if (cached) return cached;
  const id = projectId();
  const token = process.env.SANITY_API_TOKEN?.trim();
  if (!id || !token) {
    throw new Error("SANITY_PROJECT_ID and SANITY_API_TOKEN must be set (see .env.example).");
  }
  cached = createClient({
    projectId: id,
    dataset: dataset(),
    apiVersion: API_VERSION,
    token,
    useCdn: false,
    perspective: "published",
    timeout: 20_000,
  });
  return cached;
}

/** Runs a GROQ query; Sanity image URLs in the result become same-origin /media/… URLs. */
export async function query<T = any>(groq: string, params: Record<string, unknown> = {}): Promise<T> {
  // no-store: Next.js would otherwise cache these reads, and admin changes would not show.
  const result = await sanity().fetch<T>(groq, params, { cache: "no-store" });
  return hideProjectId(result);
}

/** One document by ID, always fresh (null when missing). */
export function getDoc<T = any>(id: string): Promise<T | null> {
  return sanity().fetch<T | null>(`*[_id == $id][0]`, { id }, { cache: "no-store" });
}

/** A new private document ID, e.g. newId("order") → "order.3f2a…". */
export const newId = (prefix: string) => `${prefix}.${crypto.randomUUID()}`;
/** Key for an item in a Sanity array. */
export const newKey = () => crypto.randomBytes(6).toString("hex");

/** IDs coming from URLs and request bodies: Sanity IDs only, nothing that could inject GROQ. */
export const isDocId = (id: unknown): id is string =>
  typeof id === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(id);

/* ── Images: served from /media/… (app/media/[file]/route.ts) ─────────────── */

export const MEDIA_PATH = "/media/";

export function sanityImageUrl(file: string) {
  return `https://cdn.sanity.io/images/${projectId()}/${dataset()}/${file}`;
}

export function hideProjectId<T>(value: T): T {
  const prefix = `https://cdn.sanity.io/images/${projectId()}/${dataset()}/`;
  const walk = (v: any): any => {
    if (typeof v === "string") return v.startsWith(prefix) ? MEDIA_PATH + v.slice(prefix.length) : v;
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object" && !(v instanceof Date)) {
      const out: Record<string, unknown> = {};
      for (const [k, e] of Object.entries(v)) out[k] = walk(e);
      return out;
    }
    return v;
  };
  return walk(value);
}
