// Bound decoded images/AVIF encoders, independently of libvips worker threads.
let active = false;
const waiting = [];
export async function imageWork(fn) {
  if (active) {
    if (waiting.length >= 2) throw new Error('Image processing capacity reached.');
    await new Promise(resolve => waiting.push(resolve));
  }
  active = true;
  try { return await fn(); }
  finally { const next = waiting.shift(); if (next) next(); else active = false; }
}
