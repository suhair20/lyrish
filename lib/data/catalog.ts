import "server-only";
import { isDocId, query } from "@/lib/sanity";

/**
 * Products, categories and looks from Sanity, in the same JSON shape the pages have
 * always used (`_id`, `images[].url`, `category.name`, `is_active`, `homeSections` …).
 *
 * Sanity fields (edited in lyrish-admin):
 *   product  name, description, price, mrp, stock, sizes[], colors[{name,hex}],
 *            images[] (Sanity image, or {url} for an outside link), category → category,
 *            isActive, homeSections[] ("collection" = hangs on the rail), createdAt
 *   category name, description, isListed
 *   look     title, image, width, height, cutout, pieces[{product → product, x, y}], order, isActive
 */

export const PRODUCT_FIELDS = `
  _id,
  name,
  description,
  price,
  mrp,
  stock,
  sizes,
  colors[]{ name, hex },
  "is_active": coalesce(isActive, true),
  "homeSections": coalesce(homeSections, []),
  "images": images[]{ "url": coalesce(asset->url, url), "public_id": coalesce(asset._ref, _key), view }[defined(url)],
  "category": category->{ _id, name, description, "is_list": coalesce(isListed, true) },
  "createdAt": coalesce(createdAt, _createdAt),
  "updatedAt": _updatedAt
`;

const ACTIVE = `_type == "product" && isActive != false`;
const NEWEST = `order(coalesce(createdAt, _createdAt) desc)`;

export function listProducts(limit = 50, { includeInactive = false } = {}) {
  const filter = includeInactive ? `_type == "product"` : ACTIVE;
  return query<any[]>(`*[${filter}] | ${NEWEST} [0...$limit]{ ${PRODUCT_FIELDS} }`, {
    limit: clampLimit(limit),
  });
}

export async function getProduct(id: string) {
  if (!isDocId(id)) return null;
  return query<any | null>(`*[_type == "product" && _id == $id][0]{ ${PRODUCT_FIELDS} }`, { id });
}

export async function productsByCategory(categoryId: string) {
  if (!isDocId(categoryId)) return [];
  return query<any[]>(
    `*[${ACTIVE} && category._ref == $categoryId] | ${NEWEST}{ ${PRODUCT_FIELDS} }`,
    { categoryId }
  );
}

export function listCategories({ listedOnly = false } = {}) {
  const filter = listedOnly ? `_type == "category" && isListed != false` : `_type == "category"`;
  return query<any[]>(
    `*[${filter}] | order(_createdAt desc){ _id, name, description, "is_list": coalesce(isListed, true) }`
  );
}

/** Lookbook: active looks, each with the pieces whose products are still on sale. */
export async function listLooks(limit = 12) {
  const looks = await query<any[]>(
    `*[_type == "look" && isActive != false] | order(coalesce(order, 0) asc, _createdAt asc) [0...$limit]{
      _id,
      title,
      "image": {
        "url": coalesce(image.asset->url, image.url),
        "width": coalesce(image.asset->metadata.dimensions.width, width),
        "height": coalesce(image.asset->metadata.dimensions.height, height)
      },
      "cutout": coalesce(cutout, true),
      "order": coalesce(order, 0),
      "pieces": pieces[]{ _key, x, y, "product": product->{ ${PRODUCT_FIELDS} } }
    }`,
    { limit: clampLimit(limit) }
  );
  return looks
    .map((look) => ({
      ...look,
      pieces: (look.pieces ?? []).filter((p: any) => p.product && p.product.is_active !== false),
    }))
    .filter((look) => look.pieces.length);
}

const clampLimit = (n: number) => Math.max(1, Math.min(200, Math.floor(Number(n) || 50)));
