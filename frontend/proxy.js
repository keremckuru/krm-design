import { NextResponse } from 'next/server';

// Runs before Next's optimizer cache lookup. Only genuinely static public assets
// may use that cache; legacy upload optimizer URLs enter the live media API.
export function proxy(request) {
  const params = request.nextUrl.searchParams;
  const src = params.get('url') || '';
  const validQuery = params.getAll('url').length === 1 && params.getAll('w').length === 1 &&
    params.getAll('q').length === 1 && [...params.keys()].every(k => ['url', 'w', 'q'].includes(k));
  if (validQuery && /^\/api\/media\/[a-f0-9-]+\.webp$/.test(src)) {
    const target = request.nextUrl.clone();
    target.pathname = src;
    target.search = '';
    target.searchParams.set('w', params.get('w'));
    target.searchParams.set('q', params.get('q'));
    return NextResponse.rewrite(target);
  }
  if (validQuery && (/^\/images\/[a-zA-Z0-9_-]+\.(?:webp|png|jpg)$/.test(src) ||
    /^\/krmIcon(?:Light|Dark)Mode\.png$/.test(src) ||
    /^\/_next\/static\/media\/[a-zA-Z0-9_.-]+$/.test(src))) {
    return NextResponse.next();
  }
  return Response.json({ error: 'Image not found.' }, {
    status: 404,
    headers: {
      'Cache-Control': 'private, no-store, max-age=0',
      'CDN-Cache-Control': 'no-store',
      'Surrogate-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export const config = { matcher: '/_next/image' };
