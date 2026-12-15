/** Decodes a photo file, turned the right way up if it came from a phone camera. */
export async function loadImage(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('That file couldn’t be read as an image. Try a JPG or PNG.');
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
