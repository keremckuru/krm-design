import { z } from 'zod';
import { createAuthModule } from './routes/auth.js';
import { createProjectsModule } from './routes/projects.js';
import { createMediaModule } from './routes/media.js';
import { createInquiriesModule } from './routes/inquiries.js';
import { createSettingsModule } from './routes/settings.js';
import { localDatabase } from './database-adapter.js';
import { createTransfers } from './routes/transfers.js';

/* ── Error & Response Helpers ───────────────────────────────── */

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const fail = (status, message) => {
  throw new HttpError(status, message);
};

export const json = (data, status = 200, headers = {}) =>
  Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'CDN-Cache-Control': 'no-store',
      'Surrogate-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });

export async function parseBody(req) {
  try {
    return await req.json();
  } catch {
    fail(400, 'Invalid JSON.');
  }
}

/* ── Origin Validation ───────────────────────────────────────── */

/**
 * Validates request origin against:
 * 1. Configured PUBLIC_ORIGIN (exact match)
 * 2. Any additional comma-separated origins in allowedOrigins
 * 3. Localhost / loopback origins (for development)
 */
export function isOriginAllowed(requestOrigin, configuredOrigin, extraAllowed = []) {
  if (!requestOrigin) return true; // server-side / direct requests
  if (requestOrigin === configuredOrigin) return true;
  if (extraAllowed.includes(requestOrigin)) return true;

  try {
    const url = new URL(requestOrigin);
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
      return true;
    }
  } catch {
    // Malformed origin URL -> reject
  }

  return false;
}

/* ── Application Factory ─────────────────────────────────────── */

export function createApp({
  db,
  mediaDir,
  storage,
  origin = 'http://localhost:3000',
  allowedOrigins = [],
  config = {},
}) {
  db = localDatabase(db);
  config = { ...config, origin };
  const secure = new URL(origin).protocol === 'https:';

  // Instantiate submodules
  const auth = createAuthModule({ db, origin, secure, fail, json, parseBody });
  const projects = createProjectsModule({ db, fail, json, parseBody });
  const media = createMediaModule({ db, mediaDir, storage, auth, fail, json, config });
  const inquiries = createInquiriesModule({ db, auth, json, parseBody });
  const settings = createSettingsModule({ db, auth, fail, json, parseBody });
  const transfers = createTransfers({ db, auth, media, config, fail, json, parseBody });

  async function handle(req) {
    try {
      const url = new URL(req.url);
      const path = url.pathname;
      const method = req.method;

      // Origin validation
      const requestOrigin = req.headers.get('origin');
      if (!['GET', 'HEAD'].includes(method) && !(config.cloud ? !requestOrigin || requestOrigin === origin : isOriginAllowed(requestOrigin, origin, allowedOrigins))) {
        fail(403, 'Request origin is not allowed.');
      }

      // Project administration is private for every method and future subroute.
      // Check the session before handlers can parse input or access project data.
      if (path === '/api/projects' || path.startsWith('/api/projects/')) {
        await auth.requireAdmin(req);
      }

      // Health
      if (path === '/api/health' && method === 'GET') {
        await db.prepare('SELECT 1').get();
        return json({ ok: true });
      }

      // Auth
      if (path === '/api/auth/login' && method === 'POST') return await auth.login(req);
      if (path === '/api/auth/me' && method === 'GET') return await auth.me(req);
      if (path === '/api/auth/logout' && method === 'POST') return await auth.logout(req);

      // Public Catalog & Settings
      if (path === '/api/catalog' && method === 'GET') return await projects.catalog();
      if (path === '/api/public-settings' && method === 'GET') return await settings.publicSettings();

      // Projects (Admin)
      if (path === '/api/projects') {
        if (method === 'GET') return await projects.list(url);
        if (method === 'POST') return await projects.save(req);
        if (method === 'PATCH') return await projects.reorder(req);
        if (method === 'DELETE') return await projects.remove(req);
      }
      if (path === '/api/projects/restore' && method === 'POST') {
        return await projects.restore(req);
      }
      if (/^\/api\/projects\/[a-z0-9-]{1,100}$/.test(path) && method === 'PATCH') {
        return await projects.patch(req,path.split('/').pop());
      }

      // Settings (Admin)
      if (path === '/api/settings') {
        if (method === 'GET') return await settings.get(req);
        if (method === 'POST') return await settings.save(req);
      }

      // Media
      if (path === '/api/transfers' && method === 'POST') return await transfers.issue(req);
      if (path === '/api/transfers/upload' && method === 'POST') return await transfers.upload(req);
      if (path === '/api/transfers/download' && method === 'GET') return await transfers.download(req);
      if (path === '/api/usage' && method === 'GET') {
        await auth.requireAdmin(req);
        return json(await media.usage.report());
      }
      if (path === '/api/upload' && method === 'POST') return await media.upload(req);
      if (path.startsWith('/api/media/') && ['GET', 'HEAD'].includes(method)) return await media.serve(req, path);

      // Inquiries
      if (path === '/api/inquiries') {
        if (method === 'GET') return await inquiries.list(req);
        if (method === 'POST') return await inquiries.submit(req);
      }

      fail(404, 'Not found.');
    } catch (error) {
      if (error instanceof z.ZodError) {
        return json(
          {
            error: 'Check the required fields and image list.',
            fields: error.issues.map((i) => i.path.join('.')),
          },
          400
        );
      }
      if (error instanceof HttpError) {
        return json({ error: error.message }, error.status);
      }
      console.error('API failure: operation unconfirmed');
      return json(
        { error: 'Service temporarily unavailable. Your changes have not been confirmed.' },
        503
      );
    }
  }
  const direct = new Set(['/api/transfers/upload', '/api/transfers/download']);
  const app = async req => {
    const transfer = direct.has(new URL(req.url).pathname);
    if (!transfer) return handle(req);
    const requestOrigin = req.headers.get('origin');
    if (requestOrigin && requestOrigin !== origin) return json({ error: 'Request origin is not allowed.' }, 403);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: {
      'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, GET',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '0',
      'Cache-Control': 'no-store', 'Vary': 'Origin',
    } });
    const response = await handle(req);
    response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.set('Access-Control-Expose-Headers', 'Content-Disposition');
    response.headers.append('Vary', 'Origin');
    return response;
  };
  // HTTP adapter can reject an unauthorized body before buffering its bytes.
  app.checkTransfer = transfers.check;
  return app;
}
