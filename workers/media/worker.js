import { primaryAuthorizer } from './authorization.js';

const MAX_BYTES = 6 * 1024 * 1024;
const noStore = { 'Cache-Control': 'private, no-store, max-age=0', 'CDN-Cache-Control': 'no-store',
  'Surrogate-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const hex = data => [...new Uint8Array(data)].map(b => b.toString(16).padStart(2,'0')).join('');
const failure = (status, reason = 'media_unavailable') => Response.json({ error: status === 404 ? 'Image not found.' : 'Image service temporarily unavailable.' }, { status, headers: {...noStore,...(status===503?{'X-Media-Failure':reason,'Retry-After':'1'}:{})} });
function until(promise,signal) {
  return new Promise((resolve,reject)=>{
    let aborted=signal.aborted;
    const abort=()=>{aborted=true;reject(Error('Interrupted storage read'));};
    if(aborted)reject(Error('Interrupted storage read'));
    else signal.addEventListener('abort',abort,{once:true});
    promise.then(value=>{signal.removeEventListener('abort',abort);if(aborted){void value?.body?.cancel().catch(()=>{});return;}resolve(value);},()=>{signal.removeEventListener('abort',abort);reject(Error('Storage unavailable'));});
  });
}

async function boundedBytes(body, size, signal) {
  const reader = body.getReader(), chunks = [];
  let length = 0;
  const abort = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', abort, { once: true });
  try {
    while (true) {
      if (signal.aborted) throw Error('Interrupted');
      const {done,value} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > size || length > MAX_BYTES) throw Error('Invalid length');
      chunks.push(value);
    }
    if (signal.aborted || length !== size) throw Error('Incomplete object');
    const bytes = new Uint8Array(length); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.byteLength; }
    return bytes;
  } finally { signal.removeEventListener('abort',abort); void reader.cancel().catch(() => {}); }
}

// Cache is private to this code path, NOT a public CDN response cache. Clients
// cannot request its internal keys, and every hit is reauthorized and rehashed.
export function createMediaWorker({ authorizerFactory = primaryAuthorizer, cacheProvider = env => globalThis.caches?.open(`krm-private-bytes-${env.ENVIRONMENT_ID}-${env.CACHE_NAMESPACE}`) } = {}) {
  const authorizers = new WeakMap();
  let active = 0;
  let cacheWrites = 0;
  const waiters=[];
  const releaseSlot=()=>{active--;waiters.shift()?.();};
  function acquire(signal) {
    if(signal.aborted)return Promise.resolve('request_aborted');
    if(active<2){active++;return Promise.resolve(true);}
    if(waiters.length>=8)return Promise.resolve('queue_full');
    return new Promise(resolve=>{
      const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);};
      const grant=()=>{cleanup();active++;resolve(true);};
      const cancel=()=>{const i=waiters.indexOf(grant);if(i>=0)waiters.splice(i,1);cleanup();resolve(signal.aborted?'request_aborted':'queue_timeout');};
      const timer=setTimeout(cancel,4500);signal.addEventListener('abort',cancel,{once:true});waiters.push(grant);
    });
  }
  return {
    async fetch(request, env, ctx = {waitUntil() {}}) {
      const entered=performance.now();
      const admission=await acquire(request.signal);
      if (admission!==true) return failure(503,admission);
      let handedOff = false;
      let phase='configuration';
      try {
        if (!/^[a-z0-9-]{1,40}$/.test(env.ENVIRONMENT_ID || '') || !/^[a-z0-9-]{1,60}$/.test(env.CACHE_NAMESPACE || '') || !env.MEDIA_BUCKET) return failure(503);
        const url = new URL(request.url);
        // Never accept originals, derivatives, arbitrary keys, encoded separators,
        // query negotiation, Range/conditional cache shortcuts or private routes.
        const match = url.pathname.match(/^\/api\/media\/([a-f0-9-]+\.webp)$/);
        if (!match || url.search || !['GET','HEAD'].includes(request.method)) return failure(404);
        const name = match[1];
        let authorize = authorizers.get(env);
        if (!authorize) { authorize = authorizerFactory(env); authorizers.set(env,authorize); }
        const t0 = performance.now();
        phase='authorization';
        const allowed = await authorize(name); // Always before even touching the cache.
        const t1 = performance.now();
        if (!allowed) return failure(404);
        if (allowed.key !== name || !/^[a-f0-9]{64}$/.test(allowed.sha256) || !Number.isSafeInteger(allowed.size) || allowed.size < 1 || allowed.size > MAX_BYTES) return failure(503);
        if (request.signal.aborted) return failure(503);
        phase='storage_integrity';
        const signal = AbortSignal.any([request.signal,AbortSignal.timeout(8000)]);
        let cache;
        if(env.INTERNAL_BYTE_CACHE==='1')try {cache=await until(Promise.resolve(cacheProvider(env)),signal);}catch{ /* Optional cache only. */ }
        const cacheKey = new Request(`${url.origin}/_private-byte-cache/${env.ENVIRONMENT_ID}/${env.CACHE_NAMESPACE}/${allowed.sha256}/${name}`);
        let cached;
        try { cached = cache && await until(cache.match(cacheKey),signal); } catch { /* Cache failure is a miss, never an authorization bypass. */ }
        if(signal.aborted)return failure(503);
        let body, hit = false;
        if (cached?.status === 200 && cached.headers.get('content-length') === String(allowed.size)) { body = cached.body; hit = true; }
        else {
          if (cached?.body) void cached.body.cancel().catch(() => {});
          const object = await until(env.MEDIA_BUCKET.get(name),signal);
          if (!object) return failure(404);
          if (object.size !== allowed.size || object.httpMetadata?.contentType !== 'image/webp') { void object.body.cancel().catch(() => {});return failure(503); }
          if (object.customMetadata?.sha256 && object.customMetadata.sha256 !== allowed.sha256) { void object.body.cancel().catch(() => {});return failure(503); }
          body = object.body;
        }
        if (!body) return failure(503);
        const bytes = await boundedBytes(body,allowed.size,signal);
        const t2 = performance.now();
        const checksum = hex(await crypto.subtle.digest('SHA-256',bytes));
        const t3 = performance.now();
        if (checksum !== allowed.sha256 || signal.aborted) return failure(503);
        // No byte leaves the Worker before the full checksum matches. Returning
        // a verified buffer as a response streams it without unverified tee data.
        // A slow optional cache must not retain an unbounded number of buffers
        // in waitUntil after response slots have been released.
        if (cache && !hit && cacheWrites < 1) {
          cacheWrites++;
          ctx.waitUntil((async () => {
            try { await cache.put(cacheKey,new Response(bytes,{headers:{'Content-Type':'image/webp',
              'Content-Length':String(bytes.byteLength),'Cache-Control':'public, max-age=3600'}})); }
            catch { /* Delivery does not depend on optional cache persistence. */ }
            finally { cacheWrites--; }
          })());
        }
        const headers = { ...noStore, 'Content-Type':'image/webp','Content-Length':String(bytes.byteLength) };
        if (env.MEDIA_TIMING === '1') headers['Server-Timing'] = `queue;dur=${(t0-entered).toFixed(2)}, auth;dur=${(t1-t0).toFixed(2)}, object;dur=${(t2-t1).toFixed(2)}, integrity;dur=${(t3-t2).toFixed(2)}, bytecache;desc="${hit?'hit':'miss'}"`;
        if (request.method === 'HEAD') return new Response(null,{headers});
        let offset = 0, released = false, outputController;
        const release = () => { if (!released) { released=true;releaseSlot();clearTimeout(timer);request.signal.removeEventListener('abort',abort); } };
        const abort = () => { try {outputController?.error(Error('Interrupted response'));} catch {} release(); };
        const timer = setTimeout(abort,15000);
        request.signal.addEventListener('abort',abort,{once:true});
        const stream = new ReadableStream({
          start(controller) {outputController=controller;},
          pull(controller) {
            if (request.signal.aborted) {abort();return;}
            if (offset >= bytes.byteLength) {controller.close();release();return;}
            const end = Math.min(offset+65536,bytes.byteLength);
            controller.enqueue(bytes.subarray(offset,end));offset=end;
          },
          cancel() {release();},
        });
        handedOff=true;
        return new Response(stream,{headers});
      } catch { return failure(503,phase); } // Fixed codes only; never echo URLs, driver errors, keys or tokens.
      finally { if (!handedOff) releaseSlot(); }
    },
  };
}
export default createMediaWorker();
