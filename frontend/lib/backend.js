export const cloudEnvironment = () => ['staging', 'production'].includes(process.env.APP_ENV) || (!process.env.APP_ENV && !!process.env.VERCEL);
export function backendBase() {
  const raw = process.env.BACKEND_URL;
  if (!raw && !cloudEnvironment()) return 'http://127.0.0.1:4000';
  let url;
  try { url = new URL(raw); } catch { throw new Error('Backend configuration unavailable.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
    (cloudEnvironment() && url.protocol !== 'https:')) throw new Error('Backend configuration unavailable.');
  return url.origin;
}
