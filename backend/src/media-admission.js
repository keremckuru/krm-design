// Hold a permit from before request buffering until the response has finished.
// Full-size private downloads, uploads and archive operations are exclusive.
export function mediaWeight(method, pathname) {
  if ((method === 'GET' || method === 'HEAD') && pathname.startsWith('/api/media/')) return pathname.endsWith('.original') ? 2 : 1;
  if (method === 'POST' && ['/api/upload', '/api/transfers/upload'].includes(pathname)) return 2;
  if (method === 'GET' && ['/api/transfers/download', '/api/admin/archive/export', '/api/admin/archive/media'].includes(pathname)) return 2;
  return 0;
}

export function createMediaAdmission({capacity = 2, maxWaiting = 24, waitMs = 12000} = {}) {
  let used = 0, rejected = 0;
  const waiting = [];
  function grant(weight) {
    used += weight;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      used -= weight;
      drain();
    };
  }
  function drain() {
    while (waiting.length && used + waiting[0].weight <= capacity) {
      const entry = waiting.shift();
      entry.cleanup();
      entry.resolve(grant(entry.weight));
    }
  }
  function acquire(weight, signal) {
    if (!Number.isInteger(weight) || weight < 1 || weight > capacity) throw new RangeError('Invalid media weight');
    if (signal?.aborted) return Promise.resolve(null);
    if (!waiting.length && used + weight <= capacity) return Promise.resolve(grant(weight));
    if (waiting.length >= maxWaiting) { rejected++; return Promise.resolve(null); }
    return new Promise(resolve => {
      const entry = {weight, resolve, cleanup};
      const timer = setTimeout(() => cancel(true), waitMs);
      function cleanup() { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
      function abort() { cancel(false); }
      function cancel(count) {
        const index = waiting.indexOf(entry);
        if (index < 0) return;
        waiting.splice(index, 1);
        cleanup();
        if (count) rejected++;
        resolve(null);
        drain();
      }
      waiting.push(entry);
      signal?.addEventListener('abort', abort, {once: true});
      if (signal?.aborted) abort();
    });
  }
  return {acquire, snapshot: () => ({used, waiting: waiting.length, rejected})};
}
