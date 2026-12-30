const MAX_SIDE = 1600; // sharp on a large screen
const SMALL_ENOUGH = 500 * 1024;

/** Shrinks a photo in the browser before upload: a phone photo of several MB becomes a few hundred KB. */
export async function shrinkPhoto(file) {
  let image;
  try {
    image = await createImageBitmap(file); // also turns phone photos the right way up
  } catch {
    throw new Error(`"${file.name}" could not be opened as a photo. Please use a JPG, PNG or WebP image.`);
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  if (scale === 1 && file.size <= SMALL_ENOUGH) return file;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; // JPG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob) throw new Error(`"${file.name}" could not be made smaller. Please try another photo.`);
  return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' });
}
