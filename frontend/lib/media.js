export const isUploadedImage = src => typeof src === 'string' && /^\/api\/media\/[a-f0-9-]+\.webp$/.test(src);
export function publicMediaRecoveryUrl(src) {
  const origin=publicMediaOrigin();
  if(!origin)return '';
  try {
    const url=new URL(src);
    return url.origin===origin && !url.username && !url.password && !url.search && !url.hash && isUploadedImage(url.pathname) ? url.pathname : '';
  } catch {return '';}
}
export function publicMediaOrigin() {
  if (process.env.NEXT_PUBLIC_MEDIA_DELIVERY !== 'worker') return '';
  try {
    const url = new URL(process.env.NEXT_PUBLIC_MEDIA_WORKER_ORIGIN);
    return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash && url.pathname === '/' ? url.origin : '';
  } catch { return ''; } // Misconfiguration rolls back to the existing authorized API.
}

// Choose persisted bytes; no per-request resizing or format negotiation.
// Static public artwork continues to use Next's normal optimization cache.
export function mediaImageUrl(src, width = 1080) {
  return isUploadedImage(src)
    ? publicMediaOrigin() + (width <= 828 ? mediaThumbnailUrl(src) : src.replace(/-600\.webp$/, '.webp'))
    : `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75`;
}
export function publicMediaThumbnailUrl(src) {
  return isUploadedImage(src) ? publicMediaOrigin() + mediaThumbnailUrl(src) : src;
}

export function mediaThumbnailUrl(src) {
  return isUploadedImage(src) ? src.replace(/(?:-600)?\.webp$/, '-600.webp') : src;
}
