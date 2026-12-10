export function optimizedDimensions(width, height) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width * height > 40000000) {
    throw new Error('Choose an image with at most 40 million pixels.');
  }
  const scale = Math.min(1, 2400 / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export async function optimizeArtwork(file, browser = globalThis) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
    throw new Error('Choose JPG, PNG or WebP images under 12 MB.');
  }
  const image = await browser.createImageBitmap(file, { imageOrientation: 'from-image' });
  let canvas;
  try {
    const dimensions = optimizedDimensions(image.width, image.height);
    canvas = browser.document.createElement('canvas');
    Object.assign(canvas, dimensions);
    // Transparent canvas, no background fill and no alpha:false context.
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) throw new Error('Image conversion is unavailable in this browser.');
    context.drawImage(image, 0, 0, dimensions.width, dimensions.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.90));
    // Browsers may fall back to PNG if WebP encoding is unsupported. Never label
    // that fallback as WebP or silently upload the unconverted source.
    if (!blob || blob.type !== 'image/webp') throw new Error('WebP conversion is unavailable. Try a current browser.');
    if (blob.size > 12 * 1024 * 1024) throw new Error('Optimized image exceeds the 12 MB upload limit.');
    return new File([blob], file.name.replace(/\.[^/.]+$/, '') + '.webp', { type: 'image/webp' });
  } finally {
    image.close();
    if (canvas) { canvas.width = 0; canvas.height = 0; }
  }
}

export const artworkSize = bytes => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
