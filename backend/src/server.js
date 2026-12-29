import {providerConfiguration} from './provider-usage.js';
import { createServer } from 'node:http';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { join } from 'node:path';
import { config } from './config.js';
import { configuredDatabase } from './database-adapter.js';
import { createR2Storage } from './r2-storage.js';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createApp } from './app.js';
import { createMediaAdmission, mediaWeight } from './media-admission.js';

let db;
try { db = await configuredDatabase(config); }
catch (error) { console.error('Startup refused: persistent database unavailable or schema not prepared.', error?.startupStage || 'database-initialization'); process.exit(1); }
const storage = config.storageMode === 'r2' ? createR2Storage(config.r2) : undefined;
const app = createApp({
  db,
  mediaDir: join(config.dataDir, 'media'),
  origin: config.origin,
  allowedOrigins: config.allowedOrigins,
  storage,
  config: {...config,analyticsEnabled:process.env.ANALYTICS_ENABLED==='true',analyticsGeoSecret:process.env.ANALYTICS_GEO_PROXY_SECRET,providerUsage:providerConfiguration(process.env)},
});

const admission = createMediaAdmission();
const requestStats = { received: 0, finished: 0, aborted: 0, sockets: 0, clientErrors: 0 };
const mb = bytes => Math.round(bytes / 1048576);
const eventLoop = config.cloud ? monitorEventLoopDelay({ resolution: 20 }) : null;
eventLoop?.enable();
function logMemory() {
  const m = process.memoryUsage();
  console.log(JSON.stringify({ event: 'memory-sample', rssMiB: mb(m.rss), heapUsedMiB: mb(m.heapUsed), heapTotalMiB: mb(m.heapTotal), externalMiB: mb(m.external), arrayBuffersMiB: mb(m.arrayBuffers), media: admission.snapshot(), http: {...requestStats}, eventLoopP99Ms: eventLoop ? Math.round(eventLoop.percentile(99) / 1e6) : null, eventLoopMaxMs: eventLoop ? Math.round(eventLoop.max / 1e6) : null }));
  eventLoop?.reset();
}
const memoryTimer = config.cloud ? setInterval(logMemory, 30000) : null;
memoryTimer?.unref();
if (config.cloud) logMemory();

const server = createServer(async (req, res) => {
  requestStats.received++;
  res.once('finish', () => { requestStats.finished++; });
  res.once('close', () => { if (!res.writableFinished) requestStats.aborted++; });
  if (req.method === 'GET' && req.url === '/api/live') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end('{"ok":true}');
    return;
  }
  let release;
  const disconnected = new AbortController();
  const onClose = () => disconnected.abort();
  res.once('close', onClose);
  try {
    const pathname = new URL(req.url, 'http://backend').pathname;
    const weight = mediaWeight(req.method, pathname);
    if (weight) {
      release = await admission.acquire(weight, disconnected.signal);
      if (disconnected.signal.aborted) return;
      if (!release) {
        const origin = req.headers.origin;
        const cors = origin === config.origin && pathname.startsWith('/api/transfers/') ? {'Access-Control-Allow-Origin': config.origin, 'Vary': 'Origin'} : {};
        res.writeHead(503, {'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Retry-After': '2', 'Connection': 'close', ...cors});
        res.end('{"error":"Media service busy. Please retry shortly."}');
        return;
      }
    }
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
    }
    const isTransferUpload = new URL(req.url, 'http://backend').pathname === '/api/transfers/upload' && req.method === 'POST';
    if (isTransferUpload) {
      if (headers.get('origin') && headers.get('origin') !== config.origin) throw Object.assign(new Error(), { status: 403 });
      await app.checkTransfer(new Request('http://backend' + req.url, { method: 'POST', headers }));
    }
    const chunks = [];
    let size = 0;
    const reviewEdit = req.method==='PATCH' && /^\/api\/admin\/business\/[a-f0-9-]{36}$/.test(pathname);
    const maximum = reviewEdit ? 800 * 1024 : req.url?.startsWith('/api/upload') || isTransferUpload ? 13 * 1024 * 1024 : 128 * 1024;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > maximum) {
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end('{"error":"Request is too large."}');
        return;
      }
      chunks.push(chunk);
    }
    const request = new Request('http://backend' + req.url, {
      method: req.method,
      headers,
      ...(!['GET', 'HEAD'].includes(req.method) ? { body: Buffer.concat(chunks) } : {}),
    });
    const response = await app(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) await pipeline(Readable.fromWeb(response.body), res);
    else res.end();
  } catch (error) {
    console.error('Request failed: operation unconfirmed');
    if (!res.headersSent) {
      res.writeHead(error.status || 503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    }
    res.end('{"error":"Request failed."}');
  } finally {
    res.removeListener('close', onClose);
    release?.();
  }
});

server.on('connection', socket => {
  requestStats.sockets++;
  socket.once('close', () => { requestStats.sockets--; });
});
server.on('clientError', (error, socket) => {
  requestStats.clientErrors++;
  if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
  else socket.destroy();
});
server.requestTimeout = 60000;
server.headersTimeout = 15000;
server.listen(config.port, config.host, () =>
  console.log(`KRM backend running at http://${config.host}:${config.port}`)
);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () =>
    server.close(() => {
      eventLoop?.disable();
      app.analytics.close();
      db.close();
      storage?.close();
      process.exit(0);
    })
  );
}
