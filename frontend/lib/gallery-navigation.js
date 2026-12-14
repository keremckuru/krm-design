// Pure gesture and request coordination, shared by the viewer and regression tests.
export const GALLERY_FADE_MS = 180;
export const galleryIndex = (index, count) => count ? ((index % count) + count) % count : 0;
export function distinctGalleryIndices(candidates,images) {
  const seen=new Set();
  return candidates.filter(index=>{const src=images[index];if(seen.has(src))return false;seen.add(src);return true;});
}
export function adjacentIndices(index, count, connection) {
  if (count < 2 || connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType || '')) return [];
  return [...new Set([galleryIndex(index - 1, count), galleryIndex(index + 1, count)])];
}
export function swipeAxis(dx, dy) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return null;
  return Math.abs(dx) > Math.abs(dy) * 1.25 ? 'x' : 'y';
}
export function swipeDirection(dx, elapsed, width) {
  const distance = Math.abs(dx), threshold = Math.max(36, Math.min(80, width * .18));
  return distance >= threshold || (distance >= 24 && distance / Math.max(1, elapsed) > .5) ? (dx < 0 ? 1 : -1) : 0;
}
// A newer input always wins; rapid clicks advance the desired, not displayed index.
export function createGalleryNavigation({count, initial = 0, prepare, commit, pending, error}) {
  let desired = galleryIndex(initial,count), displayed = desired, revision = 0, disposed = false;
  const select = async index => {
    desired = galleryIndex(index, count);
    const target = desired, token = ++revision;
    error('');
    if (target === displayed) { pending(false); return; }
    pending(true);
    try {
      await prepare(target);
      if (disposed || token !== revision) return;
      displayed = target;
      commit(target);
    } catch {
      if (!disposed && token === revision) error('Image unavailable');
    } finally {
      if (!disposed && token === revision) pending(false);
    }
  };
  return {select, move: direction => select(desired + direction), retry: () => select(desired), dispose: () => { disposed = true; revision++; }};
}
// Small decoded working set. Public CDN/static responses can also use HTTP cache;
// private no-store media reuse these native nodes, not a persistent byte cache.
export function createGalleryLoader(createImage, limit = 8, {recoveryUrl=()=>'',retryDelay=()=>600+Math.floor(Math.random()*600)}={}) {
  const cache = new Map();
  const trim = () => { while (cache.size > limit) cache.delete(cache.keys().next().value); };
  const load = (source,priority='auto') => {
    const key = JSON.stringify(source);
    if (cache.has(key)) {
      const cached=cache.get(key);
      if(priority==='high'&&cached.request)cached.request.fetchPriority='high';
      return cached.promise;
    }
    const entry = {};
    const promise = new Promise((resolve, reject) => {
      const image = createImage();
      let recoveryTimer,attempted=false;
      entry.request=image;
      image.fetchPriority=priority;
      const timer = setTimeout(() => {clearTimeout(recoveryTimer); image.onload = image.onerror = null; reject(new Error('Image timeout')); }, 15000);
      const fail = () => { clearTimeout(timer);clearTimeout(recoveryTimer); image.onload = image.onerror = null; reject(new Error('Image unavailable')); };
      image.onerror = () => {
        const proxy=attempted?'':recoveryUrl(image.currentSrc||image.src);
        if(!proxy){fail();return;}
        attempted=true;
        recoveryTimer=setTimeout(()=>{image.srcset='';image.src=proxy;},retryDelay());
      };
      image.onload = async () => {
        try { await image.decode(); clearTimeout(timer); image.onload = image.onerror = null; entry.image=image; resolve(image); } catch { fail(); }
      };
      image.decoding = 'async';
      image.sizes = source.sizes;
      image.srcset = source.srcSet;
      image.src = source.src;
    });
    entry.promise=promise;
    cache.set(key, entry);
    promise.catch(() => { if (cache.get(key) === entry) cache.delete(key); });
    trim();
    return promise;
  };
  load.peek = source => cache.get(JSON.stringify(source))?.image;
  load.remember = (source,image) => { cache.set(JSON.stringify(source),{image,promise:Promise.resolve(image)});trim(); };
  load.clear = () => cache.clear();
  return load;
}
