export const isUploadedImage = src => typeof src === 'string' && /^\/api\/media\/[a-f0-9-]+\.webp$/.test(src);

// Direct responsive requests retain the existing generated WebP as their source.
// Static public artwork continues to use Next's normal optimization cache.
export function mediaImageUrl(src, width = 1080) {
  return isUploadedImage(src)
    ? `${src}?w=${width}&q=75`
    : `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75`;
}

export function mediaThumbnailUrl(src) {
  return isUploadedImage(src) ? src.replace(/(?:-600)?\.webp$/, '-600.webp') : src;
}
