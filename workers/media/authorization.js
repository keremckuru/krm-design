import { createClient } from '@libsql/client/web';

// A write-mode libSQL batch is forwarded to the primary, even on a replica URL.
// No authorization result, publication flag or negative decision is cached.
export const publicMediaSQL = `SELECT o.key,o.size,o.sha256 FROM media m
 JOIN project_media r ON r.key=m.key JOIN projects p ON p.slug=r.slug
 JOIN storage_objects o ON o.key=?
 WHERE m.key=? AND p.published=1 AND p.deleted=0 AND o.variant=? LIMIT 1`;

export function primaryAuthorizer(env, clientFactory = createClient) {
  if (!/^https:\/\/[a-z0-9.-]+\.turso\.io\/?$/.test(env.TURSO_DATABASE_URL || '') || !env.TURSO_AUTH_TOKEN) throw Error('Authorization configuration unavailable.');
  const client = clientFactory({ url: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN,
    intMode: 'number', concurrency: 4,
    fetch: (input, init) => fetch(input, { ...init, redirect: 'error', signal: AbortSignal.timeout(4500) }),
  });
  return async name => {
    const canonical = name.replace(/-600\.webp$/, '.webp');
    const [scope,result] = await client.batch([
      {sql:"SELECT value FROM meta WHERE key='mediaEnvironment'",args:[]},
      { sql: publicMediaSQL, args: [name, canonical, name.endsWith('-600.webp') ? 'thumbnail' : 'full'] },
    ], 'write');
    if (scope.rows[0]?.value !== env.ENVIRONMENT_ID) throw Error('Authorization environment mismatch.');
    const row = result.rows[0];
    return row ? { key: row.key, size: row.size, sha256: row.sha256 } : null;
  };
}
