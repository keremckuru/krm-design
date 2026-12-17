import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { zodResolver } from '@hookform/resolvers/zod';
import { openDatabase, passwordHash, projectFromRow } from '../src/database.js';
import { createApp } from '../src/app.js';
import { projectSchema } from '../src/routes/projects.js';
import { inquirySchema } from '../src/routes/inquiries.js';

const origin = 'http://localhost:3000';
const key = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.webp';
const image = '/api/media/' + key;
const project = () => ({ slug: 'validation-project', title: 'Valid project', team: 'Fixture FC', country: 'Türkiye', kind: 'Club', brand: '', year: '2026', description: '', images: [image], status: 'Concept', published: false, featured: false });
const inquiry = () => ({ name: 'Example Person', email: 'visitor@example.invalid', company: '', service: 'Kit design', budget: 'I would like a quote', deadline: '', message: 'A synthetic inquiry for validation regression coverage.', website: '' });
const validationError = fields => ({ error: 'Check the required fields and image list.', fields });

function fixture(t) {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  const token = 'a'.repeat(64);
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'), 'owner@example.invalid', Date.now() + 600000);
  db.prepare('INSERT INTO media VALUES(?,?)').run(key, '2026-12-06T00:00:00.000Z');
  const app = createApp({ db, origin, mediaDir: '/unused-validation-fixture' });
  const request = (path, method = 'POST', data, authenticated = true, raw = false) => app(new Request(origin + '/api/' + path, {
    method, headers: { origin, 'content-type': 'application/json', ...(authenticated ? { cookie: 'krm-session=' + token } : {}) },
    ...(!['GET', 'HEAD'].includes(method) ? { body: raw ? data : JSON.stringify(data) } : {}),
  }));
  const snapshot = () => Object.fromEntries([
    ['projects', 'slug'], ['media', 'key'], ['project_media', 'slug,key'], ['meta', 'key'], ['revisions', 'id'],
    ['settings', 'id'], ['users', 'email'], ['sessions', 'token'], ['inquiries', 'id'], ['rate_limits', 'key'],
  ].map(([table, order]) => [table, db.prepare(`SELECT * FROM ${table} ORDER BY ${order}`).all()]));
  const unchangedFailure = async (path, method, payload, status, expected, auth = true, raw = false, throttle = false) => {
    const before = snapshot();
    const response = await request(path, method, payload, auth, raw);
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), expected);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const after = snapshot();
    if (throttle) {
      // Login intentionally increments its existing throttle before validation.
      assert.deepEqual(after.rate_limits.map(r => [r.key, r.count]), [['login', 1]]);
      after.rate_limits = before.rate_limits;
    }
    assert.deepEqual(after, before);
  };
  return { db, request, snapshot, unchangedFailure };
}

const invalidProjects = [
  ['empty object', {}, ['slug', 'title', 'team', 'country', 'kind', 'brand', 'year', 'description', 'images', 'status', 'published', 'featured']],
  ['null object', null, ['']], ['array object', [], ['']],
  ['missing title', { ...project(), title: undefined }, ['title']],
  ['null title', { ...project(), title: null }, ['title']],
  ['numeric title', { ...project(), title: 123 }, ['title']],
  ['blank title after trim', { ...project(), title: ' \t ' }, ['title']],
  ['title over 150', { ...project(), title: 'a'.repeat(151) }, ['title']],
  ['team over 100', { ...project(), team: 'a'.repeat(101) }, ['team']],
  ['country over 100', { ...project(), country: 'a'.repeat(101) }, ['country']],
  ['brand over 150', { ...project(), brand: 'a'.repeat(151) }, ['brand']],
  ['description over 10000', { ...project(), description: 'a'.repeat(10001) }, ['description']],
  ['uppercase slug', { ...project(), slug: 'Invalid' }, ['slug']],
  ['slug over 100', { ...project(), slug: 'a'.repeat(101) }, ['slug']],
  ['non-four-digit year', { ...project(), year: '2026-01-01' }, ['year']],
  ['numeric year is not coerced', { ...project(), year: 2026 }, ['year']],
  ['invalid kind', { ...project(), kind: 'club' }, ['kind']],
  ['invalid status', { ...project(), status: 'Draft' }, ['status']],
  ['string boolean is not coerced', { ...project(), published: 'true' }, ['published']],
  ['null default is not undefined', { ...project(), homepage: null }, ['homepage']],
  ['empty images', { ...project(), images: [] }, ['images']],
  ['31 images', { ...project(), images: Array(31).fill(image) }, ['images']],
  ['nested image path', { ...project(), images: [image, { url: image }] }, ['images.1']],
  ['remote media URL', { ...project(), images: ['https://example.invalid/a.webp'] }, ['images.0']],
  ['media traversal', { ...project(), images: ['/api/media/../a.webp'] }, ['images.0']],
  ['invalid static format', { ...project(), images: ['/images/a.svg'] }, ['images.0']],
  ['thumbnail reference', { ...project(), images: ['/api/media/' + key.replace('.webp', '-600.webp')] }, []],
  ['zero revision', { ...project(), revision: 0 }, ['revision']],
  ['fractional revision', { ...project(), revision: 1.5 }, ['revision']],
  ['string revision', { ...project(), revision: '1' }, ['revision']],
  ['null revision', { ...project(), revision: null }, ['revision']],
  ...Object.entries({ title: 150, team: 100, country: 100, brand: 150, description: 10000 }).map(([field, max]) => ['UTF-16 ' + field + ' boundary', { ...project(), [field]: '😀'.repeat(max / 2 + 1) }, [field]]),
];
// Thumbnail-shaped paths pass the existing regex but fail the media-row lookup.
for (const [name, payload, fields] of invalidProjects) test('project validation: ' + name, async t => {
  const f = fixture(t);
  await f.unchangedFailure('projects', 'POST', payload, 400, fields.length ? validationError(fields) : { error: 'An uploaded image is missing. Upload it again.' });
});

test('project valid boundaries, trimming, defaults, enum values and stripped unknown keys', async t => {
  const f = fixture(t);
  const input = { ...project(), slug: 'a'.repeat(100), title: '  ' + 'a'.repeat(150) + '  ', team: 'a'.repeat(100), country: 'a'.repeat(100), brand: 'a'.repeat(150), year: '0000', description: 'a'.repeat(10000), images: Array(30).fill(image), kind: 'National', status: 'Produced', injected: { published: true }, deleted: true, order: -100 };
  const result = await f.request('projects', 'POST', input);
  assert.equal(result.status, 200);
  const saved = await result.json();
  assert.equal(saved.title, input.title.trim()); assert.equal(saved.homepage, true);
  assert.equal(saved.published, false); assert.equal(saved.deleted, false); assert.equal(saved.revision, 1);
  assert.equal(saved.images.length, 30); assert.equal(saved.injected, undefined);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM project_media WHERE slug=?').get(saved.slug).n, 1);
  assert.equal(projectSchema.safeParse({ ...project(), homepage: false, status: 'Commissioned' }).success, true);
  assert.equal(projectSchema.safeParse(project()).success, true);
});

test('oversized invalid image collection stops at the collection boundary without state changes', async t => {
  const f = fixture(t);
  await f.unchangedFailure('projects', 'POST', { ...project(), images: Array(31).fill(null) }, 400, validationError(['images']));
});

test('oversized invalid order collection stops at the collection boundary without state changes', async t => {
  const f = fixture(t);
  await f.unchangedFailure('projects', 'PATCH', { slugs: Array(10001).fill(null), orderRevision: 1 }, 400, validationError(['slugs']));
});

test('safeParse and parse preserve defaults, optional fields, and ordered issue paths', () => {
  const parsed = projectSchema.parse({ ...project(), originalSlug: '', revision: undefined, title: ' Valid project ' });
  assert.equal(parsed.title, 'Valid project'); assert.equal(parsed.homepage, true); assert.equal(parsed.originalSlug, '');
  const invalid = { ...project(), title: '', images: [123, '/images/a.svg'], published: null };
  const result = projectSchema.safeParse(invalid);
  assert.equal(result.success, false);
  assert.deepEqual(result.error.issues.map(i => i.path.join('.')), ['title', 'images.0', 'images.1', 'published']);
  assert.throws(() => projectSchema.parse(invalid), error => {
    assert.deepEqual(error.issues.map(i => i.path.join('.')), ['title', 'images.0', 'images.1', 'published']); return true;
  });
});

test('project update/delete/restore conflicts, media rollback and publication state retain their contract', async t => {
  const f = fixture(t);
  let p = await (await f.request('projects', 'POST', project())).json();
  await f.unchangedFailure('projects', 'POST', { ...p, title: '', published: true }, 400, validationError(['title']));
  await f.unchangedFailure('projects', 'POST', { ...p, title: 'Rollback', images: ['/api/media/deadbeef.webp'] }, 400, { error: 'An uploaded image is missing. Upload it again.' });
  await f.unchangedFailure('projects', 'POST', { ...p, originalSlug: 'different-slug' }, 400, { error: 'An existing project URL cannot be changed.' });
  p = await (await f.request('projects', 'POST', { ...p, published: true, originalSlug: p.slug, extra: 'strip' })).json();
  assert.equal(p.published, true); assert.equal(p.revision, 2); assert.equal(p.extra, undefined);
  await f.unchangedFailure('projects', 'POST', { ...p, revision: 1 }, 409, { error: 'This project changed in another session. Reload it before saving.' });
  await f.unchangedFailure('projects', 'DELETE', { slug: p.slug, revision: '2' }, 400, validationError(['revision']));
  assert.equal((await f.request('projects', 'DELETE', { slug: p.slug, revision: p.revision, extra: true })).status, 200);
  p = projectFromRow(f.db.prepare('SELECT * FROM projects WHERE slug=?').get(p.slug));
  assert.equal(p.deleted, true); assert.equal(p.published, false);
  await f.unchangedFailure('projects/restore', 'POST', { slug: p.slug }, 400, validationError(['revision']));
  await f.unchangedFailure('projects/restore', 'POST', { slug: p.slug, revision: p.revision - 1 }, 409, { error: 'This project changed in another session. Reload it before saving.' });
  const restored = await (await f.request('projects/restore', 'POST', { slug: p.slug, revision: p.revision })).json();
  assert.equal(restored.deleted, false); assert.equal(restored.published, false);
  assert.equal(f.db.prepare('SELECT key FROM project_media WHERE slug=?').get(p.slug).key, key);
});

for (const [name, slugs, revision, status, expected] of [
  ['oversized slugs', Array(10001).fill('x'), 1, 400, validationError(['slugs'])],
  ['non-string member', [1], 1, 400, validationError(['slugs.0'])],
  ['malformed collection', null, 1, 400, validationError(['slugs'])],
  ['fractional order revision', [], 1.5, 400, validationError(['orderRevision'])],
  ['string order revision', [], '1', 400, validationError(['orderRevision'])],
  ['stale order revision', [], 0, 409, { error: 'Project order changed. Reload the project list.' }],
  ['unsafe integer order revision', [], 2 ** 53, 409, { error: 'Project order changed. Reload the project list.' }],
  ['empty incomplete order', [], 1, 409, { error: 'Project list changed. Reload before reordering.' }],
  ['10000 slugs schema boundary', Array(10000).fill('x'), 1, 409, { error: 'Project list changed. Reload before reordering.' }],
]) test('order validation: ' + name, async t => {
  const f = fixture(t); await f.unchangedFailure('projects', 'PATCH', { slugs, orderRevision: revision }, status, expected);
});

test('valid reordering strips unknown keys and preserves row revisions and media relationships', async t => {
  const f = fixture(t);
  const slugs = f.db.prepare('SELECT slug FROM projects ORDER BY position').all().map(r => r.slug).reverse();
  const before = f.snapshot();
  assert.equal((await f.request('projects', 'PATCH', { slugs, orderRevision: 1, deleted: true })).status, 200);
  assert.deepEqual(f.db.prepare('SELECT slug FROM projects ORDER BY position').all().map(r => r.slug), slugs);
  assert.deepEqual(f.snapshot().projects.map(p => [p.slug, p.revision, p.published, p.deleted]), before.projects.map(p => [p.slug, p.revision, p.published, p.deleted]));
});

const validEmails = ['person@example.invalid', 'first.last+tag@example.com', "o'hara@example.com", 'user@sub.example.com', 'USER@EXAMPLE.COM', 'a@b.co'];
const invalidEmails = ['', 'missing-at.example.com', 'a@localhost', 'a..b@example.com', '.a@example.com', ' a@example.com', 'a@example.com ', 'a@-example.com'];
for (const email of validEmails) test('email contract accepts ' + email, async t => {
  const f = fixture(t);
  assert.equal((await f.request('settings', 'POST', { email, terms: '', revision: 1 })).status, 200);
  assert.equal(inquirySchema.safeParse({ ...inquiry(), email }).success, true);
});
for (const email of invalidEmails) test('email contract rejects ' + JSON.stringify(email), async t => {
  const f = fixture(t);
  await f.unchangedFailure('settings', 'POST', { email, terms: '', revision: 1 }, 400, validationError(['email']));
  assert.equal(inquirySchema.safeParse({ ...inquiry(), email }).success, false);
});

for (const [name, payload, fields] of [
  ['missing terms', { email: 'studio@example.invalid', revision: 1 }, ['terms']],
  ['null terms', { email: 'studio@example.invalid', terms: null, revision: 1 }, ['terms']],
  ['terms over limit', { email: 'studio@example.invalid', terms: 'a'.repeat(30001), revision: 1 }, ['terms']],
  ['email over limit', { email: 'a'.repeat(190) + '@example.com', terms: '', revision: 1 }, ['email']],
  ['string revision', { email: 'studio@example.invalid', terms: '', revision: '1' }, ['revision']],
  ['UTF-16 terms boundary', { email: 'studio@example.invalid', terms: '😀'.repeat(15001), revision: 1 }, ['terms']],
]) test('settings validation: ' + name, async t => {
  const f = fixture(t); await f.unchangedFailure('settings', 'POST', payload, 400, validationError(fields));
});

test('settings accepts boundary lengths, strips extras, preserves errors and concurrency', async t => {
  const f = fixture(t);
  const email = 'a'.repeat(188) + '@example.com'; assert.equal(email.length, 200);
  const payload = { email, terms: 'a'.repeat(30000), revision: 1, private: 'strip' };
  const saved = await (await f.request('settings', 'POST', payload)).json();
  assert.deepEqual(saved, { email, terms: payload.terms, revision: 2, collectionStudioVersion: 1 });
  await f.unchangedFailure('settings', 'POST', payload, 409, { error: 'Settings changed in another session. Reload before saving.' });
  await f.unchangedFailure('settings', 'POST', payload, 401, { error: 'Please sign in again.' }, false);
});

for (const [name, payload, fields] of [
  ['missing credentials', {}, ['email', 'password']],
  ['null credentials', null, ['']],
  ['invalid email', { email: 'invalid', password: 'test' }, ['email']],
  ['empty password', { email: 'owner@example.invalid', password: '' }, ['password']],
  ['password over 256', { email: 'owner@example.invalid', password: 'a'.repeat(257) }, ['password']],
  ['non-string password', { email: 'owner@example.invalid', password: 123 }, ['password']],
  ['UTF-16 password boundary', { email: 'owner@example.invalid', password: '😀'.repeat(129) }, ['password']],
]) test('login validation: ' + name, async t => {
  const f = fixture(t); await f.unchangedFailure('auth/login', 'POST', payload, 400, validationError(fields), false, false, true);
});

test('login valid password boundary, lowercase account lookup and stripped extra properties', async t => {
  const f = fixture(t); const password = 'a'.repeat(256);
  f.db.prepare('INSERT INTO users VALUES(?,?)').run('owner@example.invalid', passwordHash(password));
  const r = await f.request('auth/login', 'POST', { email: 'OWNER@EXAMPLE.INVALID', password, role: 'other' }, false);
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true });
  assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 2);
});

const invalidInquiries = [
  ['empty object', {}, ['name', 'email', 'company', 'service', 'budget', 'deadline', 'message', 'website']],
  ['name below trimmed minimum', { ...inquiry(), name: ' a ' }, ['name']],
  ['name over 120', { ...inquiry(), name: 'a'.repeat(121) }, ['name']],
  ['company over 150', { ...inquiry(), company: 'a'.repeat(151) }, ['company']],
  ['service missing', { ...inquiry(), service: '' }, ['service']],
  ['service over 80', { ...inquiry(), service: 'a'.repeat(81) }, ['service']],
  ['budget over 80', { ...inquiry(), budget: 'a'.repeat(81) }, ['budget']],
  ['deadline over 100', { ...inquiry(), deadline: 'a'.repeat(101) }, ['deadline']],
  ['deadline is not coerced', { ...inquiry(), deadline: 123 }, ['deadline']],
  ['message below trimmed minimum', { ...inquiry(), message: ' ' + 'a'.repeat(19) + ' ' }, ['message']],
  ['message over 8000', { ...inquiry(), message: 'a'.repeat(8001) }, ['message']],
  ['honeypot filled', { ...inquiry(), website: 'https://example.invalid' }, ['website']],
  ['null optional-looking field', { ...inquiry(), company: null }, ['company']],
  ...Object.entries({ name: 120, company: 150, service: 80, budget: 80, deadline: 100, message: 8000 }).map(([field, max]) => ['UTF-16 ' + field + ' boundary', { ...inquiry(), [field]: '😀'.repeat(max / 2 + 1) }, [field]]),
];
for (const [name, payload, fields] of invalidInquiries) test('inquiry validation: ' + name, async t => {
  const f = fixture(t); await f.unchangedFailure('inquiries', 'POST', payload, 400, validationError(fields), false);
});

test('inquiry boundaries, trim, unknown fields, date string contract and deduplication remain stable', async t => {
  const f = fixture(t);
  const payload = { ...inquiry(), name: '  ' + 'a'.repeat(120) + '  ', company: 'a'.repeat(150), service: 'a'.repeat(80), budget: 'a'.repeat(80), deadline: 'a'.repeat(100), message: '  ' + 'a'.repeat(8000) + '  ', extra: 'strip' };
  const first = await f.request('inquiries', 'POST', payload, false); assert.equal(first.status, 200);
  const saved = await first.json(); assert.equal(saved.ok, true);
  const before = f.snapshot();
  assert.deepEqual(await (await f.request('inquiries', 'POST', payload, false)).json(), saved);
  assert.deepEqual(f.snapshot(), before);
  const stored = JSON.parse(f.db.prepare('SELECT data FROM inquiries WHERE id=?').get(saved.id).data);
  assert.equal(stored.name.length, 120); assert.equal(stored.message.length, 8000); assert.equal(stored.extra, undefined);
  // The existing API bounds a free-text date string; it does not promise calendar validation.
  for (const deadline of ['', '2026-02-30', 'not-a-date']) assert.equal(inquirySchema.safeParse({ ...inquiry(), deadline }).success, true);
});

for (const path of ['projects', 'settings', 'inquiries', 'auth/login']) test(path + ' malformed JSON keeps its existing error response', async t => {
  const f = fixture(t);
  await f.unchangedFailure(path, 'POST', '{broken-json', 400, { error: 'Invalid JSON.' }, true, true, path === 'auth/login');
});

test('UTF-16 minimum lengths and string boundaries retain accepted non-BMP payloads', () => {
  assert.equal(projectSchema.safeParse({ ...project(), title: '😀'.repeat(75) }).success, true);
  assert.equal(inquirySchema.safeParse({ ...inquiry(), name: '😀', message: '😀'.repeat(10) }).success, true);
});

test('installed Zod resolver retains transformed values, nested field paths and messages', async () => {
  const resolver = zodResolver(projectSchema);
  const options = { fields: {}, shouldUseNativeValidation: false, criteriaMode: 'all' };
  const valid = await resolver({ ...project(), title: '  Valid  ' }, {}, options);
  assert.deepEqual(valid.errors, {}); assert.equal(valid.values.title, 'Valid'); assert.equal(valid.values.homepage, true);
  const invalid = await resolver({ ...project(), images: [123] }, {}, options);
  assert.deepEqual(invalid.values, {}); assert.ok(invalid.errors.images[0].message);
  assert.deepEqual(Object.keys(invalid.errors), ['images']);
});
