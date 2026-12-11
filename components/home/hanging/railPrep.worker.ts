/**
 * Cuts garment photos out of their studio backgrounds off the main thread (see railPrep.ts),
 * so the page and the intro stay smooth while the hanging rail gets ready.
 */
import { photoPixels, prepare } from "./railPrep";

// Typed by hand: pulling in the full worker types would clash with the page (DOM) types.
const scope = self as unknown as {
  onmessage: ((e: MessageEvent<{ id: number; url: string }>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};

scope.onmessage = async (e) => {
  const { id, url } = e.data;
  try {
    // Ask for WebP like a page image does: same look and transparency, ~7x smaller than PNG.
    const res = await fetch(url, { headers: { Accept: "image/avif,image/webp,image/*,*/*;q=0.8" } });
    if (!res.ok) throw new Error(`${res.status}`);
    const bmp = await createImageBitmap(await res.blob());
    const { canvas, ...prep } = prepare(bmp);
    bmp.close();
    const pixels = photoPixels(canvas as OffscreenCanvas);
    const bitmap = (canvas as OffscreenCanvas).transferToImageBitmap();
    scope.postMessage({ id, ok: true, prep, bitmap, pixels }, [bitmap, pixels.buffer]);
  } catch {
    scope.postMessage({ id, ok: false });
  }
};
