/** Decodes a photo file, turned the right way up if it came from a phone camera. */
export async function loadImage(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('That file couldn’t be read as an image. Try a JPG or PNG.');
  }
}
