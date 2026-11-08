/**
 * Receipt photo compression (before upload).
 *
 * Phone cameras produce 3–12 MB, 4000px+ images; a receipt stays perfectly
 * legible at 1600px on the long side as JPEG q≈0.7 (typically 150–400 KB), so
 * every upload, signed-URL download and the storage bill shrink ~10×.
 *
 * Best effort by design: PDFs (and anything that isn't an image) pass through
 * untouched, and any manipulator failure (old dev client without the native
 * module, corrupt file) falls back to the original URI — the 10 MB guard in
 * attachmentService still applies to whatever is uploaded.
 *
 * Needs the `expo-image-manipulator` native module (a dev-client rebuild).
 *
 * @module services/api/imageCompression
 */

/** Longest edge after compression. */
export const RECEIPT_MAX_DIMENSION = 1600;

/** JPEG quality (0–1). */
export const RECEIPT_JPEG_QUALITY = 0.7;

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif']);

/** Lower-cased extension of a URI path, ignoring query/fragment. */
function extensionOf(uri: string): string {
  const path = uri.split(/[?#]/)[0];
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/** Whether a picked file should go through the image pipeline. */
export function isCompressibleImage(uri: string): boolean {
  const ext = extensionOf(uri);
  // Picker URIs without an extension are camera/library images.
  return ext === '' || IMAGE_EXTENSIONS.has(ext);
}

/**
 * Resize that fits `width × height` inside `max` on the long side, or null
 * when it already fits (never upscales). Only the long side is given so the
 * manipulator keeps the aspect ratio.
 */
export function resizeTarget(
  width: number,
  height: number,
  max: number = RECEIPT_MAX_DIMENSION
): { width: number } | { height: number } | null {
  if (!(width > 0 && height > 0)) return null;
  if (width <= max && height <= max) return null;
  return width >= height ? { width: max } : { height: max };
}

/** The slice of expo-image-manipulator this module uses (injectable for tests). */
export interface ImageManipulatorLike {
  manipulate(uri: string): {
    resize(size: { width?: number | null; height?: number | null }): unknown;
    renderAsync(): Promise<{
      width: number;
      height: number;
      saveAsync(options: { compress: number; format: 'jpeg' }): Promise<{ uri: string }>;
    }>;
  };
}

function loadManipulator(): ImageManipulatorLike {
  // Lazy: tests/web never load the native module unless compressing.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('expo-image-manipulator') as typeof import('expo-image-manipulator');
  return mod.ImageManipulator as unknown as ImageManipulatorLike;
}

/**
 * Downscale (if needed) and re-encode a receipt photo as JPEG. Returns the
 * URI to upload: the compressed temp file, or `uri` unchanged when the file
 * isn't an image or compression failed.
 */
export async function compressReceiptImage(
  uri: string,
  manipulator?: ImageManipulatorLike
): Promise<string> {
  if (!isCompressibleImage(uri)) return uri;
  try {
    const context = (manipulator ?? loadManipulator()).manipulate(uri);
    let image = await context.renderAsync();
    const target = resizeTarget(image.width, image.height);
    if (target) {
      context.resize(target);
      image = await context.renderAsync();
    }
    const saved = await image.saveAsync({ compress: RECEIPT_JPEG_QUALITY, format: 'jpeg' });
    return saved.uri || uri;
  } catch (error) {
    console.warn('[Attachments] Compression skipped, uploading the original:', error);
    return uri;
  }
}
