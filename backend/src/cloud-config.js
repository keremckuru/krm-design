import { resolve } from 'node:path';

// Configuration errors identify names, never secret values.
export function readConfig(env = process.env, root = process.cwd()) {
  const required = name => {
    if (!env[name] || /PLACEHOLDER|REPLACE_ME/.test(env[name])) throw new Error(`Configure ${name}.`);
    return env[name];
  };
  const profile = env.APP_ENV || (env.NODE_ENV === 'production' || env.RENDER ? 'production' : 'local');
  if (!['local', 'test', 'staging', 'production'].includes(profile)) throw new Error('Invalid APP_ENV.');
  const cloud = ['staging', 'production'].includes(profile);
  const databaseMode = env.DATABASE_MODE || 'local', storageMode = env.STORAGE_MODE || 'local';
  if (!['local', 'turso'].includes(databaseMode) || !['local', 'r2'].includes(storageMode)) throw new Error('Invalid persistence mode.');
  if (cloud && (databaseMode !== 'turso' || storageMode !== 'r2')) throw new Error('Cloud profiles require DATABASE_MODE=turso and STORAGE_MODE=r2.');
  if (env.RENDER && !cloud) throw new Error('Render requires a cloud APP_ENV.');
  const origin = env.PUBLIC_ORIGIN || 'http://localhost:3000';
  function endpoint(value, name, remote = cloud) {
    let url;
    try { url = new URL(value); } catch { throw new Error(`Invalid ${name}.`); }
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
        !(remote ? ['https:'] : ['http:', 'https:']).includes(url.protocol)) throw new Error(`Invalid ${name}.`);
    return url.origin;
  }
  endpoint(origin, 'PUBLIC_ORIGIN');
  let databaseUrl, databaseToken, r2;
  if (databaseMode === 'turso') {
    databaseUrl = required('TURSO_DATABASE_URL');
    if (!/^https:\/\/[a-z0-9.-]+\.turso\.io\/?$/.test(databaseUrl)) throw new Error('TURSO_DATABASE_URL must be the primary HTTPS libSQL endpoint.');
    databaseToken = required('TURSO_AUTH_TOKEN');
  }
  if (storageMode === 'r2') {
    const accountId = required('R2_ACCOUNT_ID');
    if (!/^[a-f0-9]{32}$/.test(accountId)) throw new Error('Invalid R2_ACCOUNT_ID.');
    const expected = `https://${accountId}.r2.cloudflarestorage.com`;
    if (endpoint(required('R2_ENDPOINT'), 'R2_ENDPOINT', true) !== expected) throw new Error('R2_ENDPOINT does not match the account.');
    const bucket = required('R2_BUCKET');
    if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket)) throw new Error('Invalid R2_BUCKET.');
    r2 = { endpoint: expected, bucket, accessKeyId: required('R2_ACCESS_KEY_ID'), secretAccessKey: required('R2_SECRET_ACCESS_KEY') };
  }
  const number = (name, fallback, min, max) => {
    const value = Number(env[name] ?? fallback);
    if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(`Invalid ${name}.`);
    return value;
  };
  const uploadBudget = number('UPLOAD_BUDGET_BYTES', 8500000000, 1, 8999999999);
  const warningBytes = number('STORAGE_WARNING_BYTES', 7000000000, 1, 8999999999);
  if (warningBytes > uploadBudget) throw new Error('STORAGE_WARNING_BYTES exceeds upload budget.');
  const statisticsMediaLimit=env.ARCHIVE_MEDIA_WARNING_LIMIT_BYTES?number('ARCHIVE_MEDIA_WARNING_LIMIT_BYTES',null,1,Number.MAX_SAFE_INTEGER):null;
  const statisticsWarningPercentages=(env.ARCHIVE_WARNING_PERCENTAGES||'75,90,100').split(',').map(Number);
  if(statisticsWarningPercentages.length!==3||statisticsWarningPercentages.some((n,i)=>!Number.isFinite(n)||n<=0||n>100||(i>0&&n<=statisticsWarningPercentages[i-1])))throw new Error('Invalid ARCHIVE_WARNING_PERCENTAGES.');
  const publicBackend = env.BACKEND_PUBLIC_ORIGIN ? endpoint(env.BACKEND_PUBLIC_ORIGIN, 'BACKEND_PUBLIC_ORIGIN') : null;
  if (cloud && !publicBackend) required('BACKEND_PUBLIC_ORIGIN');
  return { profile, cloud, databaseMode, storageMode, databaseUrl, databaseToken, r2, mediaTiming: env.MEDIA_TIMING === '1',
    dataDir: resolve(root, env.DATA_DIR || 'data'), databasePath: resolve(root, env.DATA_DIR || 'data', 'portfolio.sqlite'),
    origin, publicBackend, uploadBudget, warningBytes, statisticsMediaLimit, statisticsWarningPercentages, enforceBudget: cloud || env.ENFORCE_STORAGE_BUDGET === '1',
    port: number('PORT', env.BACKEND_PORT || 4000, 1, 65535), host: env.BACKEND_HOST || '0.0.0.0',
    allowedOrigins: cloud ? [] : (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),
  };
}
