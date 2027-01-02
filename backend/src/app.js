import {annual} from './routes/annual.js';
import {clientReview} from './routes/review.js';
import {createAdminArchiveTools} from './admin-archive-tools.js';
import {createProviderUsage} from './provider-usage.js';
import {createSocialModule} from './routes/social.js';
import {createVisitorAnalytics} from './visitor-analytics.js';
import {createSystemHealth} from './system-health.js';
import {createLocalMediaStorage} from './media-storage.js';
import { z } from 'zod';
import { createAuthModule } from './routes/auth.js';
import { createProjectsModule } from './routes/projects.js';
import { createMediaModule } from './routes/media.js';
import { createBusinessModule } from './routes/business.js';
import { createInquiriesModule } from './routes/inquiries.js';
import { createSettingsModule } from './routes/settings.js';
import { localDatabase } from './database-adapter.js';
import { createTransfers } from './routes/transfers.js';
import { createArchiveStatistics } from './archive-statistics.js';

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
  clock = () => new Date(),
}) {
  db = localDatabase(db);
  config = { ...config, origin };
  const secure = new URL(origin).protocol === 'https:';

  // Instantiate submodules
  const auth = createAuthModule({ db, origin, secure, fail, json, parseBody });
  const projects = createProjectsModule({ db, fail, json, parseBody, clock });
  const media = createMediaModule({ db, mediaDir, storage, auth, fail, json, config });
  const business = createBusinessModule({db,auth,json,parseBody,fail});
  const inquiries = createInquiriesModule({ db, auth, json, parseBody });
  const settings = createSettingsModule({ db, auth, fail, json, parseBody, clock, analytics:config.analyticsEnabled===true });
  const transfers = createTransfers({ db, auth, media, config, fail, json, parseBody });
  const statistics = createArchiveStatistics({db,auth,json,config,diagnostics:()=>media.usage.diagnostics()});

  const social=createSocialModule({db,auth,json,parseBody,fail});
  const analytics=createVisitorAnalytics({db,auth,json,parseBody,fail,enabled:config.analyticsEnabled===true,geoSecret:config.analyticsGeoSecret});
  const systemHealth=createSystemHealth({db,auth,json,fail,storage:storage||createLocalMediaStorage(mediaDir)});

  const archiveTools = createAdminArchiveTools({db, auth, json, fail});
  const providerUsage = createProviderUsage({config: config.providerUsage, thresholds: config.statisticsWarningPercentages});

  async function handle(req) {
    try {
      const url = new URL(req.url);
      const path = url.pathname;
      const method = req.method;
      if(path.startsWith('/api/admin/statistics/')||(path==='/api/admin/statistics'&&method!=='GET'))await auth.requireAdmin(req);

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

      if(path==='/api/analytics/view'&&method==='POST'){if(req.headers.get('origin')!==origin)fail(403,'Request origin is not allowed.');return await analytics.collect(req);}
      if(path==='/api/admin/social')return await social(req);
      if(path==='/api/admin/analytics')return await analytics.report(req);
      if(path==='/api/admin/system-health')return await systemHealth(req);

      if (path === '/api/admin/archive/export' || path === '/api/admin/archive/media') return await archiveTools(req, path);
      if (path === '/api/admin/provider-usage') {
        await auth.requireAdmin(req);
        if (method !== 'GET') fail(405, 'Method not allowed.');
        const refresh = url.searchParams.get('refresh');
        if (refresh !== null && refresh !== '1') fail(400, 'Invalid refresh value.');
        return json(await providerUsage(refresh === '1'));
      }

      // Health
      if(path==='/api/admin/statistics'&&method==='GET')return await statistics.get(req);
      // Process liveness must not depend on the database transaction queue.
      if (path === '/api/live' && method === 'GET') {
        return json({ ok: true });
      }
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
      if (path === '/api/homepage-hero' && method === 'GET') return await db.transaction(async()=>{await projects.publishDue();return settings.hero();});

      // Projects (Admin)
      if (path === '/api/projects') {
        if (method === 'GET') return await projects.list(url);
        if (method === 'POST') return await projects.save(req);
        if (method === 'PATCH') return await projects.reorder(req);
        if (method === 'DELETE') return await projects.remove(req);
      }
      const versions = /^\/api\/projects\/([a-z0-9-]{1,100})\/versions$/.exec(path);
      if (versions && method === 'GET') return await projects.versions(versions[1], url.searchParams.get('before'));
      if (path === '/api/projects/design-year' && method === 'POST') return await projects.assignDesignYear(req);
      if (path === '/api/projects/duplicate' && method === 'POST') return await projects.duplicate(req);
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

      if(path==='/api/review'&&method==='POST')return await clientReview(req,{db,json,parseBody,fail});
      const edition=/^\/api\/(admin\/)?annual\/([1-9]\d{3})$/.exec(path);
      if(edition)return await annual(req,edition[2],!!edition[1],{db,auth,json,parseBody,fail});
      const businessPath=/^\/api\/admin\/business(?:\/([^/]+))?$/.exec(path);
      if(businessPath)return await business(req,url,businessPath[1]);

      // Inquiries
      if (method === 'DELETE' && path.startsWith('/api/inquiries/')) {
        return await inquiries.remove(req, path.slice('/api/inquiries/'.length));
      }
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
  app.analytics=analytics;
  return app;
}
