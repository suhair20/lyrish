import { sanityImageUrl } from "@/lib/sanity";

// Product photos stored in Sanity, served from this site so their URLs never show the
// Sanity project. Same as the Dedox store.
const FILE_PATTERN = /^[a-f0-9]{40}-\d+x\d+\.(jpe?g|png|webp|gif|avif)$/i;
const PASS_THROUGH = ["content-type", "content-length", "etag", "last-modified"];

export async function GET(request: Request, { params }: { params: { file: string } }) {
  if (!FILE_PATTERN.test(params.file) || !process.env.SANITY_PROJECT_ID) {
    return new Response("Not found", { status: 404 });
  }
  const { search } = new URL(request.url);
  const upstream = await fetch(sanityImageUrl(params.file) + search, { cache: "no-store" });
  if (!upstream.ok || !upstream.body) {
    return new Response("Not found", { status: upstream.status === 404 ? 404 : 502 });
  }
  const headers = new Headers();
  for (const name of PASS_THROUGH) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(upstream.body, { status: 200, headers });
}
