// Free Render cold starts can take approximately a minute. Extend the budget
// only for the explicit public catalog/hero reads; never retry mutations,
// sessions, admin requests or private media. No cached data or auth fallback.
export const publicReadTimeout = (path, authenticated, cloud) =>
  cloud && !authenticated && ['catalog','homepage-hero'].includes(path) ? 75000 : 30000;
