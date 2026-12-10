/**
 * WebP sizes for catalogue photos: <key>/<width>.webp. Used by the WooCommerce import
 * and the admin photo-upload job. sharp runs only in background work, never per
 * request (CLAUDE.md section 2), so callers import this from scripts and jobs only.
 */
import sharp from "sharp";

export const IMAGE_WIDTHS = [400, 800, 1200] as const;

export interface PutStore {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
}

/** Write every size under `key` and return the displayed size of the original. */
export async function writeWebpSizes(
  input: Buffer,
  key: string,
  store: PutStore,
): Promise<{ width: number; height: number }> {
  // .rotate() applies EXIF orientation; metadata after rotation gives the displayed size.
  const base = sharp(input, { failOn: "error" }).rotate();
  const { width, height } = await base
    .clone()
    .toBuffer({ resolveWithObject: true })
    .then((r) => r.info);
  // The largest size is written last: its presence marks the image as complete.
  for (const w of IMAGE_WIDTHS) {
    const webp = await base
      .clone()
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    await store.put(`${key}/${w}.webp`, webp, "image/webp");
  }
  return { width, height };
}
