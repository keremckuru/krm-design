// Numeric durations only. No request IDs, object names, URLs, sessions or SQL.
export function mediaTiming(enabled) {
  let last = performance.now();
  const values = [];
  return {
    mark(name) { const now=performance.now();if(enabled)values.push(`${name};dur=${(now-last).toFixed(2)}`);last=now; },
    duration(name,value) {if(enabled && Number.isFinite(value))values.push(`${name};dur=${value.toFixed(2)}`);},
    headers() {return enabled?{'Server-Timing':values.join(', ')}:{};},
  };
}
