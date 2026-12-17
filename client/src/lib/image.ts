import { pickKitColors } from './kitColors';

/** Decodes a photo file, turned the right way up if it came from a phone camera. */
export async function loadImage(file: File): Promise<ImageBitmap> {
  const usable = await toUsableImage(file);
  try {
    return await createImageBitmap(usable, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('That file couldn’t be read as an image. Try a JPG or PNG.');
  }
}

/* ---------- iPhone photos (HEIC) ---------- */

const HEIC_TYPES = ['image/heic', 'image/heif', 'image/heic-sequence', 'image/heif-sequence'];
const HEIC_BRANDS = new Set(['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'hevm', 'hevs']);

/** What the file picker should offer: the usual web images plus iPhone photos. */
export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif,.heic,.heif';

/**
 * Is this an iPhone-style HEIC/HEIF photo? Checks the file itself, because Windows often
 * gives these files no type at all. AVIF uses the same container, so it's told apart by
 * its brands.
 */
export async function isHeicFile(file: Blob & { name?: string }): Promise<boolean> {
  if (HEIC_TYPES.includes(file.type)) return true;
  const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  return isHeicHeader(head);
}

/** Reads the "ftyp" box at the start of an ISO media file (exported for tests). */
export function isHeicHeader(head: Uint8Array): boolean {
  const text = (from: number, to: number) => String.fromCharCode(...head.subarray(from, to));
  if (head.length < 16 || text(4, 8) !== 'ftyp') return false;
  const boxSize = Math.min(head.length, (head[0] << 24) | (head[1] << 16) | (head[2] << 8) | head[3]);
  const brands = [text(8, 12)];
  for (let i = 16; i + 4 <= boxSize; i += 4) brands.push(text(i, i + 4));
  if (brands.some((b) => b === 'avif' || b === 'avis')) return false;
  return brands.some((b) => HEIC_BRANDS.has(b) || b === 'mif1' || b === 'msf1');
}

/**
 * Returns a file every browser can show and the server accepts: iPhone HEIC photos are
 * converted to JPEG (turned the right way up), anything else is returned unchanged. The
 * converter is only downloaded the first time someone picks a HEIC photo.
 */
export async function toUsableImage(file: File): Promise<File> {
  if (!(await isHeicFile(file))) return file;
  try {
    const { heicTo } = await import('heic-to/csp');
    const jpeg = await heicTo({ blob: file, type: 'image/jpeg', quality: 0.92 });
    const name = (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg';
    return new File([jpeg], name, { type: 'image/jpeg', lastModified: file.lastModified });
  } catch {
    throw new Error(
      `“${file.name}” looks like an iPhone photo but couldn’t be converted. Try exporting it as a JPG.`,
    );
  }
}

/** Longest side, in pixels, that uploaded photos are scaled down to. */
export const PHOTO_MAX = 2000;
/** Photos smaller than this (and within PHOTO_MAX) are uploaded as they are. */
const KEEP_BELOW = 900 * 1024;

/** Size to scale an image to so its longest side is at most max (never enlarges). */
export function fitWithin(width: number, height: number, max = PHOTO_MAX) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Makes a phone photo smaller before upload: at most PHOTO_MAX pixels on the long side,
 * saved as JPEG. Small images and GIFs (which may be animated) are left alone, and so is
 * anything that wouldn't actually get smaller.
 */
export async function shrinkPhoto(file: File): Promise<File> {
  if (file.type === 'image/gif') return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return file; // let the server decide what to do with it
  }
  const { width, height } = fitWithin(bitmap.width, bitmap.height);
  if (file.size <= KEEP_BELOW && width === bitmap.width) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff'; // transparent PNG areas become white rather than black
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
  if (!blob || blob.size >= file.size) return file;
  const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
  return new File([blob], name, { type: 'image/jpeg', lastModified: file.lastModified });
}

/** Scales a picked picture down for use as a profile cover, saved as JPEG. */
export async function coverFromImage(image: ImageBitmap): Promise<Blob> {
  const { width, height } = fitWithin(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
  if (!blob) throw new Error('That picture couldn’t be prepared. Try a JPG or PNG.');
  return blob;
}

/* ---------- shirt colours from a photo ---------- */

/**
 * Reads a shirt's main and second colour from a photo (a picked file or a saved photo's
 * URL). Returns null if the photo can't be read.
 */
export async function colorsFromPhoto(
  source: File | string,
): Promise<{ primary: string; secondary: string } | null> {
  try {
    const file =
      typeof source === 'string'
        ? new File([await (await fetch(source)).blob()], 'photo')
        : source;
    const bitmap = await loadImage(file);
    const { width, height } = fitWithin(bitmap.width, bitmap.height, 120);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    return pickKitColors(ctx.getImageData(0, 0, width, height).data, width, height);
  } catch {
    return null;
  }
}
