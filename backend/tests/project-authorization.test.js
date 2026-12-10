import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { openDatabase, passwordHash, projectFromRow } from '../src/database.js';

const origin = 'https://studio.example.invalid';
const allowedOrigin = 'https://preview.example.invalid';
const email = 'admin@example.invalid';
const fixturePasswordHash = passwordHash('synthetic-authorization-test-password');
const mediaKeys = [
  '11111111-1111-4111-8111-111111111111.webp',
  '22222222-2222-4222-8222-222222222222.webp',
];
const sessionQuery = 'SELECT email FROM sessions WHERE token=? AND expires>?';
const hash = token => createHash('sha256').update(token).digest('hex');

// Snapshot raw rows, including JSON, flags, timestamps, positions and revision history.
// The auth database is included too, so a denied write cannot silently change it.
function snapshot(db) {
  return Object.fromEntries([
    ['projects', 'slug'], ['meta', 'key'], ['revisions', 'id'],
    ['media', 'key'], ['project_media', 'slug,key'], ['settings', 'id'],
    ['users', 'email'], ['sessions', 'token'], ['inquiries', 'id'], ['rate_limits', 'key'],
  ].map(([table, order]) => [table, db.prepare(`SELECT * FROM ${table} ORDER BY ${order}`).all()]));
}

function request(path, method, body, cookie, requestOrigin = origin) {
  const headers = { 'content-type': 'application/json' };
  if (cookie !== undefined) headers.cookie = cookie;
  if (requestOrigin !== null) headers.origin = requestOrigin;
  return new Request(origin + path, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

async function fixture(t) {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  const queries = [];
  // Record application SQL separately from fixture setup and snapshot reads.
  const appDb = {
    prepare(sql) { queries.push(sql); return db.prepare(sql); },
    exec(sql) { queries.push(sql); return db.exec(sql); },
  };
  const app = createApp({
    db: appDb,
    mediaDir: join(tmpdir(), 'krm-authorization-unused-media'),
    origin,
    allowedOrigins: [allowedOrigin],
  });
  db.prepare('INSERT INTO users VALUES(?,?)').run(email, fixturePasswordHash);
  for (const key of mediaKeys) db.prepare('INSERT INTO media VALUES(?,?)').run(key, '2026-01-01T00:00:00.000Z');

  const projects = {};
  for (const [index, state] of ['published', 'draft', 'trashed'].entries()) {
    const data = {
      slug: `authorization-${state}`, title: `Authorization ${state}`, team: 'Fixture club',
      country: 'Türkiye', kind: 'Club', brand: 'Fixture brand', year: '2026',
      description: 'Synthetic project for authorization regression testing.',
      images: ['/api/media/' + mediaKeys[index % mediaKeys.length]],
      status: 'Concept', published: state === 'published', featured: false, homepage: true,
    };
    db.prepare('INSERT INTO projects(slug,data,published,deleted,position,revision,updated) VALUES(?,?,?,?,?,?,?)')
      .run(data.slug, JSON.stringify(data), +data.published, +(state === 'trashed'), 6 + index, 4, '2026-01-01T00:00:00.000Z');
    db.prepare('INSERT INTO project_media VALUES(?,?)').run(data.slug, mediaKeys[index % mediaKeys.length]);
    projects[state] = projectFromRow(db.prepare('SELECT * FROM projects WHERE slug=?').get(data.slug));
  }
  db.prepare("UPDATE meta SET value='7' WHERE key='orderRevision'").run();
  db.prepare('INSERT INTO revisions(slug,data,created) VALUES(?,?,?)')
    .run(projects.published.slug, JSON.stringify(projects.published), '2026-01-01T00:00:00.000Z');

  const tokens = Object.fromEntries(['valid', 'expired', 'revoked', 'unknown'].map(name => [name, randomBytes(32).toString('hex')]));
  for (const name of ['valid', 'expired', 'revoked']) {
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(tokens[name]), email, Date.now() + (name === 'expired' ? -60000 : 3600000));
  }
  const cookies = Object.fromEntries(Object.entries(tokens).map(([name, token]) => [name, 'krm-session=' + token]));
  const logout = await app(request('/api/auth/logout', 'POST', undefined, cookies.revoked));
  assert.equal(logout.status, 200);
  assert.equal(db.prepare('SELECT 1 FROM sessions WHERE token=?').get(hash(tokens.revoked)), undefined);
  queries.length = 0;
  return { db, app, queries, projects, cookies };
}

const operations = [
  { name: 'create', path: '/api/projects', method: 'POST', body: f => ({ ...f.projects.draft, slug: 'authorization-new', revision: undefined, published: true }) },
  { name: 'update', path: '/api/projects', method: 'POST', body: f => ({ ...f.projects.published, title: 'Unauthorized update', images: ['/api/media/' + mediaKeys[1]], originalSlug: f.projects.published.slug }) },
  { name: 'publish', path: '/api/projects', method: 'POST', body: f => ({ ...f.projects.draft, published: true, originalSlug: f.projects.draft.slug }) },
  { name: 'unpublish', path: '/api/projects', method: 'POST', body: f => ({ ...f.projects.published, published: false, originalSlug: f.projects.published.slug }) },
  { name: 'reorder', path: '/api/projects', method: 'PATCH', body: f => ({ slugs: f.db.prepare('SELECT slug FROM projects WHERE deleted=0 ORDER BY position,slug').all().map(p => p.slug).reverse(), orderRevision: 7 }) },
  { name: 'soft-delete', path: '/api/projects', method: 'DELETE', body: f => ({ slug: f.projects.published.slug, revision: f.projects.published.revision }) },
  { name: 'restore', path: '/api/projects/restore', method: 'POST', body: f => ({ slug: f.projects.trashed.slug, revision: f.projects.trashed.revision }) },
];
const deniedSessions = [
  ['missing session', () => undefined],
  ['malformed session', () => 'krm-session=too-short'],
  ['non-hex session', () => 'krm-session=' + 'z'.repeat(64)],
  ['unknown session', f => f.cookies.unknown],
  ['expired session', f => f.cookies.expired],
  ['revoked session', f => f.cookies.revoked],
];
const origins = [['without Origin', null], ['configured Origin', origin], ['extra allowed Origin', allowedOrigin]];

for (const operation of operations) {
  for (const [sessionName, getCookie] of deniedSessions) {
    for (const [originName, requestOrigin] of origins) {
      test(`${operation.name}: rejects ${sessionName}, ${originName}, without reading body or changing state`, async t => {
        const f = await fixture(t);
        const req = request(operation.path, operation.method, operation.body(f), getCookie(f), requestOrigin);
        const before = snapshot(f.db);
        let bodyReads = 0;
        req.json = async () => { bodyReads++; throw new Error('Body must not be parsed before authorization'); };
        f.queries.length = 0;

        const response = await f.app(req);

        assert.equal(response.status, 401);
        assert.deepEqual(await response.json(), { error: 'Please sign in again.' });
        assert.equal(response.headers.get('cache-control'), 'no-store');
        assert.equal(bodyReads, 0);
        assert.equal(req.bodyUsed, false);
        assert.ok(f.queries.every(sql => sql === sessionQuery), 'Only session lookup may access the database before authorization');
        assert.deepEqual(snapshot(f.db), before);
      });
    }
  }
}

for (const operation of operations.filter((op, index, all) => all.findIndex(other => other.path === op.path && other.method === op.method) === index)) {
  test(`${operation.method} ${operation.path}: authorization precedes malformed JSON and project lookup`, async t => {
    const f = await fixture(t);
    const req = new Request(origin + operation.path, { method: operation.method, body: '{invalid-json' });
    const before = snapshot(f.db);
    const response = await f.app(req);
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: 'Please sign in again.' });
    assert.equal(req.bodyUsed, false);
    assert.deepEqual(f.queries, []);
    assert.deepEqual(snapshot(f.db), before);
  });
}

test('admin namespace protects list, trash and future project subroutes by default', async t => {
  const f = await fixture(t);
  const before = snapshot(f.db);
  for (const [path, method] of [
    ['/api/projects', 'GET'], ['/api/projects?trash=1', 'GET'],
    ['/api/projects/future-operation', 'POST'], ['/api/projects/future-operation', 'PUT'],
  ]) {
    assert.equal((await f.app(request(path, method, undefined))).status, 401);
  }
  assert.deepEqual(snapshot(f.db), before);
  assert.equal((await f.app(request('/api/projects/future-operation', 'POST', {}, f.cookies.valid))).status, 404);
});

test('anonymous bulk-style requests cannot publish or delete records', async t => {
  const f = await fixture(t);
  const before = snapshot(f.db);
  const responses = await Promise.all([
    f.app(request('/api/projects', 'POST', { ...f.projects.draft, published: true })),
    f.app(request('/api/projects', 'POST', { ...f.projects.published, published: false })),
    f.app(request('/api/projects', 'DELETE', { slug: f.projects.draft.slug, revision: 4 })),
    f.app(request('/api/projects', 'DELETE', { slug: f.projects.published.slug, revision: 4 })),
  ]);
  assert.deepEqual(responses.map(r => r.status), [401, 401, 401, 401]);
  assert.deepEqual(snapshot(f.db), before);
});

test('authenticated project lifecycle preserves media, publication, ordering and revision conflicts', async t => {
  const f = await fixture(t);
  const send = async (path, method = 'GET', body, expected = 200) => {
    const response = await f.app(request(path, method, body, f.cookies.valid));
    assert.equal(response.status, expected);
    return response.json();
  };
  const refs = slug => f.db.prepare('SELECT key FROM project_media WHERE slug=? ORDER BY key').all(slug).map(row => row.key);
  const inCatalog = async slug => (await send('/api/catalog')).some(p => p.slug === slug);

  let p = await send('/api/projects', 'POST', { ...f.projects.draft, slug: 'authorization-lifecycle', revision: undefined });
  assert.equal(p.revision, 1);
  assert.equal(await inCatalog(p.slug), false);
  assert.deepEqual(refs(p.slug), [mediaKeys[1]]);

  const stale = p;
  p = await send('/api/projects', 'POST', { ...p, originalSlug: p.slug, title: 'Authenticated update', images: mediaKeys.map(key => '/api/media/' + key) });
  assert.equal(p.revision, 2);
  assert.deepEqual(refs(p.slug), mediaKeys);
  let before = snapshot(f.db);
  await send('/api/projects', 'POST', { ...stale, title: 'Stale overwrite' }, 409);
  assert.deepEqual(snapshot(f.db), before);

  p = await send('/api/projects', 'POST', { ...p, published: true });
  assert.equal(await inCatalog(p.slug), true);
  p = await send('/api/projects', 'POST', { ...p, published: false });
  assert.equal(await inCatalog(p.slug), false);
  assert.deepEqual(refs(p.slug), mediaKeys);

  const listResponse = await f.app(request('/api/projects', 'GET', undefined, f.cookies.valid));
  assert.equal(listResponse.status, 200);
  const orderRevision = Number(listResponse.headers.get('x-order-revision'));
  const list = await listResponse.json();
  const slugs = list.map(item => item.slug).reverse();
  const revisionBeforeReorder = p.revision;
  const reordered = await send('/api/projects', 'PATCH', { slugs, orderRevision });
  assert.equal(reordered.orderRevision, orderRevision + 1);
  assert.deepEqual((await send('/api/projects')).map(item => item.slug), slugs);
  assert.equal((await send('/api/projects')).find(item => item.slug === p.slug).revision, revisionBeforeReorder);
  assert.deepEqual(refs(p.slug), mediaKeys);
  before = snapshot(f.db);
  await send('/api/projects', 'PATCH', { slugs, orderRevision }, 409);
  assert.deepEqual(snapshot(f.db), before);

  await send('/api/projects', 'DELETE', { slug: p.slug, revision: p.revision });
  assert.equal((await send('/api/projects')).some(item => item.slug === p.slug), false);
  assert.equal(await inCatalog(p.slug), false);
  const trashed = (await send('/api/projects?trash=1')).find(item => item.slug === p.slug);
  assert.equal(trashed.deleted, true);
  assert.equal(trashed.published, false);
  assert.deepEqual(refs(p.slug), mediaKeys);
  before = snapshot(f.db);
  await send('/api/projects/restore', 'POST', { slug: p.slug, revision: p.revision }, 409);
  assert.deepEqual(snapshot(f.db), before);
  p = await send('/api/projects/restore', 'POST', { slug: p.slug, revision: trashed.revision });
  assert.equal(p.deleted, false);
  assert.equal(p.published, false);
  assert.equal(p.revision, trashed.revision + 1);
  assert.deepEqual(refs(p.slug), mediaKeys);

  // Bulk publish/draft/delete use these same single-record endpoints in parallel.
  for (const published of [true, false]) {
    const responses = await Promise.all([p, f.projects.draft].map(item => send('/api/projects', 'POST', { ...item, published })));
    p = responses[0];
    f.projects.draft = responses[1];
    assert.deepEqual(responses.map(item => item.published), [published, published]);
  }
  await Promise.all([p, f.projects.draft].map(item => send('/api/projects', 'DELETE', { slug: item.slug, revision: item.revision })));
  assert.deepEqual(refs(p.slug), mediaKeys);
  assert.deepEqual(refs(f.projects.draft.slug), [mediaKeys[1]]);
});

test('public reads stay public and origin validation still protects authenticated writes', async t => {
  const f = await fixture(t);
  for (const path of ['/api/catalog', '/api/public-settings', '/api/health']) {
    assert.equal((await f.app(request(path, 'GET', undefined))).status, 200);
  }
  const before = snapshot(f.db);
  const response = await f.app(request('/api/projects', 'POST', { ...f.projects.published, title: 'Disallowed origin' }, f.cookies.valid, 'https://attacker.example.invalid'));
  assert.equal(response.status, 403);
  assert.deepEqual(snapshot(f.db), before);
  const withoutOrigin = await f.app(request('/api/projects', 'POST', { ...f.projects.published, title: 'Authenticated server client' }, f.cookies.valid, null));
  assert.equal(withoutOrigin.status, 200);
});
