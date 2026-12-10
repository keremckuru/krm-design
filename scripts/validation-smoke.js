import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function validationSmoke({ origin, db, snapshot }) {
  let checks = 0;
  const login = await fetch(origin + '/api/auth/login', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'smoke@example.com', password: 'only-for-automated-tests' }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0]; checks++;
  const send = (path, method, payload, raw = false) => fetch(origin + path, {
    method, headers: { origin, cookie, 'content-type': 'application/json' }, body: raw ? payload : JSON.stringify(payload),
  });
  const error = fields => ({ error: 'Check the required fields and image list.', fields });
  const seed = JSON.parse(db.prepare('SELECT data FROM projects ORDER BY position LIMIT 1').get().data);
  const p = { ...seed, slug: 'validation-smoke-' + randomUUID(), published: false, homepage: false, featured: false };
  const inquiry = { name: 'Example Person', email: 'validation-smoke@example.invalid', company: '', service: 'Kit design', budget: 'I would like a quote', deadline: 'not-a-date', message: 'A synthetic HTTP validation compatibility inquiry.', website: '' };
  const emptyProjectFields = ['slug', 'title', 'team', 'country', 'kind', 'brand', 'year', 'description', 'images', 'status', 'published', 'featured'];
  const cases = [
    ['/api/projects', 'POST', {}, 400, error(emptyProjectFields)],
    ['/api/projects', 'POST', null, 400, error([''])],
    ['/api/projects', 'POST', { ...p, title: '😀'.repeat(76) }, 400, error(['title'])],
    ['/api/projects', 'POST', { ...p, images: Array(31).fill('/images/fixture.webp') }, 400, error(['images'])],
    ['/api/projects', 'POST', { ...p, images: ['/images/fixture.webp', 123] }, 400, error(['images.1'])],
    ['/api/projects', 'POST', { ...p, published: 'true' }, 400, error(['published'])],
    ['/api/projects', 'PATCH', { slugs: Array(10001).fill('x'), orderRevision: 1 }, 400, error(['slugs'])],
    ['/api/projects', 'PATCH', { slugs: [123], orderRevision: '1' }, 400, error(['slugs.0', 'orderRevision'])],
    ['/api/projects', 'DELETE', { slug: p.slug }, 400, error(['revision'])],
    ['/api/projects/restore', 'POST', { slug: p.slug, revision: null }, 400, error(['revision'])],
    ['/api/settings', 'POST', { email: 'invalid', terms: '', revision: 1 }, 400, error(['email'])],
    ['/api/settings', 'POST', { email: 'studio@example.invalid', terms: 'x'.repeat(30001), revision: 1 }, 400, error(['terms'])],
    ['/api/inquiries', 'POST', { ...inquiry, message: 'too short' }, 400, error(['message'])],
    ['/api/inquiries', 'POST', { ...inquiry, website: 'honeypot' }, 400, error(['website'])],
    ['/api/inquiries', 'POST', { ...inquiry, email: 'invalid', deadline: null }, 400, error(['email', 'deadline'])],
  ];
  for (const [path, method, payload, status, expected] of cases) {
    const before = snapshot();
    const response = await send(path, method, payload);
    assert.equal(response.status, status, method + ' ' + path);
    assert.deepEqual(await response.json(), expected);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(snapshot(), before); checks++;
  }
  for (const [size, status, expected] of [
    [128 * 1024, 400, error(emptyProjectFields)],
    [128 * 1024 + 1, 413, { error: 'Request is too large.' }],
  ]) {
    const before = snapshot();
    const response = await send('/api/projects', 'POST', '{}' + ' '.repeat(size - 2), true);
    assert.equal(response.status, status); assert.deepEqual(await response.json(), expected);
    assert.deepEqual(snapshot(), before); checks++;
  }
  const createdResponse = await send('/api/projects', 'POST', { ...p, title: ' Valid HTTP project ', extra: 'strip', deleted: true });
  assert.equal(createdResponse.status, 200);
  const created = await createdResponse.json();
  assert.equal(created.title, 'Valid HTTP project'); assert.equal(created.extra, undefined); assert.equal(created.deleted, false); checks++;
  const update = await send('/api/projects', 'POST', { ...created, published: true });
  assert.equal(update.status, 200); const updated = await update.json(); assert.equal(updated.revision, created.revision + 1); checks++;
  const beforeConflict = snapshot();
  const conflict = await send('/api/projects', 'POST', created);
  assert.equal(conflict.status, 409); assert.deepEqual(await conflict.json(), { error: 'This project changed in another session. Reload it before saving.' });
  assert.deepEqual(snapshot(), beforeConflict); checks++;
  const settings = await (await fetch(origin + '/api/settings', { headers: { cookie } })).json();
  const savedSettings = await send('/api/settings', 'POST', { ...settings, email: 'studio@example.invalid', terms: 'x'.repeat(30000), unknown: true });
  assert.equal(savedSettings.status, 200); const saved = await savedSettings.json(); assert.equal(saved.unknown, undefined); assert.equal(saved.revision, settings.revision + 1); checks++;
  const beforeSettingsConflict = snapshot();
  const staleSettings = await send('/api/settings', 'POST', settings);
  assert.equal(staleSettings.status, 409); assert.deepEqual(snapshot(), beforeSettingsConflict); checks++;
  const accepted = await send('/api/inquiries', 'POST', { ...inquiry, unknown: true });
  assert.equal(accepted.status, 200); const receipt = await accepted.json(); assert.equal(receipt.ok, true);
  const stored = JSON.parse(db.prepare('SELECT data FROM inquiries WHERE id=?').get(receipt.id).data);
  assert.equal(stored.unknown, undefined); assert.equal(stored.deadline, 'not-a-date'); checks++;
  const beforeRetry = snapshot();
  assert.deepEqual(await (await send('/api/inquiries', 'POST', inquiry)).json(), receipt);
  assert.deepEqual(snapshot(), beforeRetry); checks++;
  assert.equal((await send('/api/auth/logout', 'POST')).status, 200); checks++;
  console.log(`PASS ${checks} validation/proxy compatibility checks (limits, field paths, rollback, forms and revisions).`);
  return checks;
}
