export const isUploadedImage = src => typeof src === 'string' && /^\/api\/media\/[a-f0-9-]+\.webp$/.test(src);

// Choose persisted bytes; no per-request resizing or format negotiation.
// Static public artwork continues to use Next's normal optimization cache.
export function mediaImageUrl(src, width = 1080) {
  return isUploadedImage(src)
    ? (width <= 828 ? mediaThumbnailUrl(src) : src.replace(/-600\.webp$/, '.webp'))
    : `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75`;
}

export function mediaThumbnailUrl(src) {
  return isUploadedImage(src) ? src.replace(/(?:-600)?\.webp$/, '-600.webp') : src;
}
