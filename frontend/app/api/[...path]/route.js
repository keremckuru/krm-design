export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 90;
import { revalidatePath } from 'next/cache';
import { backendBase } from '../../../lib/backend.js';
import {analyticsGeoHeaders} from '../../../lib/analytics-geo-proxy.js';
async function proxy(request, { params }) {
    const { path } = await params;
    const media = path[0] === 'media';
    let base;
    try { base = backendBase(); } catch { return Response.json({ error: 'Service temporarily unavailable.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
    const target = new URL('/api/' + path.map(encodeURIComponent).join('/'), base); target.search = new URL(request.url).search;
    const headers = new Headers(); for (const key of ['content-type', 'cookie', 'origin', 'accept', 'dnt', 'sec-gpc']) { const value = request.headers.get(key); if (value) headers.set(key, value); }
    if(path[0]==='analytics'&&path[1]==='view'&&path.length===2&&request.method==='POST'){
        for(const [key,value] of Object.entries(analyticsGeoHeaders(request,path)))headers.set(key,value);
    }
    if (path[0] === 'transfers' && ['upload', 'download'].includes(path[1]) && path.length === 2) {
        const authorization = request.headers.get('authorization');
        if (authorization) headers.set('authorization', authorization);
    }
    const isCloud = ['staging', 'production'].includes(process.env.APP_ENV) || (!process.env.APP_ENV && !!process.env.VERCEL);
    const idempotentPublicRead = !media && ['GET', 'HEAD'].includes(request.method) && !headers.has('cookie') && !headers.has('authorization') && isCloud;
    const attempts = idempotentPublicRead ? 2 : 1;
    try {
        const started = performance.now();
        let upstream;
        for (let attempt = 0; attempt < attempts; attempt++) {
            try {
                upstream = await fetch(target, { method: request.method, headers, body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body, duplex: 'half', redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(idempotentPublicRead ? 25000 : 30000) });
                if (![502, 503, 504].includes(upstream.status) || attempt + 1 >= attempts || performance.now() - started >= 20000) break;
                await upstream.body?.cancel().catch(() => {});
            } catch (error) {
                if (attempt + 1 >= attempts || performance.now() - started >= 20000) throw error;
            }
            await new Promise(resolve => setTimeout(resolve, 1500));
        }
        const outgoing = new Headers(); for (const key of ['content-type', 'set-cookie', 'cache-control', 'cdn-cache-control', 'surrogate-control', 'vary', 'content-length', 'content-disposition', 'x-order-revision', 'x-content-type-options']) { const value = upstream.headers.get(key); if (value) outgoing.set(key, value); }
        if (media) {
            if (process.env.MEDIA_TIMING === '1') outgoing.set('server-timing', [upstream.headers.get('server-timing'), `proxy;dur=${(performance.now()-started).toFixed(2)}`].filter(Boolean).join(', '));
            outgoing.set('cache-control', 'private, no-store, max-age=0');
            outgoing.set('cdn-cache-control', 'no-store');
            outgoing.set('surrogate-control', 'no-store');
        }
        if (!(path[0]==='admin' && path[1]==='business') && path.join('/') !== 'review' && path.join('/') !== 'analytics/view' && ['POST', 'PATCH', 'DELETE'].includes(request.method) && upstream.status >= 200 && upstream.status < 300) {
            revalidatePath('/', 'layout');
        }
        return new Response(upstream.body, { status: upstream.status, headers: outgoing });
    } catch (e) {
        if (media) return Response.json({ error: 'Image service temporarily unavailable.' }, { status: 503, headers: { 'Cache-Control': 'private, no-store, max-age=0', 'CDN-Cache-Control': 'no-store', 'Surrogate-Control': 'no-store' } });
        console.error('API proxy failure: upstream unavailable');
        return Response.json({ error: 'Service temporarily unavailable. Please try again.' }, { status: 503 });
    }
}
export { proxy as GET, proxy as HEAD, proxy as POST, proxy as PATCH, proxy as DELETE };
