import assert from 'node:assert/strict';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import sharp from 'sharp';

// Runs only against the parent smoke runner's identity-checked temporary fixture.
export async function mediaPrivacySmoke({ origin, db, snapshot, restartBackend }) {
  let checks = 0;
  const login = await fetch(origin + '/api/auth/login', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'smoke@example.com', password: 'only-for-automated-tests' }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const original = await sharp({ create: { width: 2100, height: 1400, channels: 3, background: '#24647a' } }).png().toBuffer();
  const form = new FormData(); form.set('file', new Blob([original], { type: 'image/png' }), 'synthetic.png');
  const upload = await fetch(origin + '/api/upload', { method: 'POST', headers: { cookie, origin }, body: form });
  assert.equal(upload.status, 200);
  const image = await upload.json();
  const legacy = '/_next/image?url=' + encodeURIComponent(image.url) + '&w=640&q=75';
  const seed = JSON.parse(db.prepare('SELECT data FROM projects ORDER BY position LIMIT 1').get().data);
  const send = async (path, method, body) => {
    const response = await fetch(origin + path, { method, headers: { cookie, origin, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal(response.status, 200, path); return response.json();
  };
  let p = await send('/api/projects', 'POST', { ...seed, slug: 'privacy-' + randomUUID(), images: [image.url], published: true, homepage: false, featured: false });
  // Deliberately first: this exact new regression must fail on the H-01 baseline.
  assert.equal((await fetch(origin + legacy, { headers: { accept: 'image/webp' } })).status, 200);
  assert.equal((await fetch(origin + legacy, { headers: { accept: 'image/webp' } })).status, 200);
  p = await send('/api/projects', 'POST', { ...p, published: false });
  assert.equal((await fetch(origin + image.url)).status, 404);
  const revokedImage = await fetch(origin + legacy, { headers: { accept: 'image/webp' } });
  console.log('H-01 REGRESSION', JSON.stringify({ directAfterDraft: 404, optimizedAfterDraft: revokedImage.status, cache: revokedImage.headers.get('x-nextjs-cache'), cacheControl: revokedImage.headers.get('cache-control') }));
  assert.equal(revokedImage.status, 404, 'H-01: identical warmed optimizer URL must obey current publication');
  checks++;

  const expired = randomBytes(32).toString('hex'), revoked = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(expired).digest('hex'), 'smoke@example.com', Date.now() - 10000);
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(revoked).digest('hex'), 'smoke@example.com', Date.now() + 60000);
  assert.equal((await fetch(origin + '/api/auth/logout', { method: 'POST', headers: { origin, cookie: 'krm-session=' + revoked } })).status, 200);
  const sessions = [undefined, 'krm-session=bad', 'krm-session=' + 'z'.repeat(64), 'krm-session=' + randomBytes(32).toString('hex'), 'krm-session=' + expired, 'krm-session=' + revoked, cookie];
  const originalUrl = image.url.replace(/\.webp$/, '.original');
  const paths = [image.url, image.thumbnail, originalUrl, image.url + '?w=640&q=75', image.thumbnail + '?w=384&q=75', legacy];
  function headers(response, status) {
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.equal(response.headers.get('cdn-cache-control'), 'no-store');
    assert.equal(response.headers.get('surrogate-control'), 'no-store');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('x-nextjs-cache'), null);
    if (status === 200) assert.ok(['image/webp', 'application/octet-stream'].includes(response.headers.get('content-type')));
    else assert.match(response.headers.get('content-type'), /application\/json/);
  }
  async function matrix(label, visible, target = image) {
    const targetOriginal = target.url.replace(/\.webp$/, '.original');
    const targetPaths = [target.url, target.thumbnail, targetOriginal, target.url + '?w=640&q=75', target.thumbnail + '?w=384&q=75', '/_next/image?url=' + encodeURIComponent(target.url) + '&w=640&q=75'];
    for (const session of sessions) for (const path of targetPaths) for (let attempt = 0; attempt < 2; attempt++) {
      const before = snapshot();
      const status = session === cookie || (visible && path !== targetOriginal) ? 200 : 404;
      const response = await fetch(origin + path, { headers: { accept: 'image/webp', ...(session ? { cookie: session } : {}) } });
      assert.equal(response.status, status, label + ' ' + path); headers(response, status);
      if (path === targetOriginal && status === 200) {
        assert.equal(response.headers.get('content-disposition'), 'attachment; filename="' + targetOriginal.split('/').pop() + '"');
        assert.deepEqual(Buffer.from(await response.arrayBuffer()), original);
      } else if (status === 404) assert.deepEqual(await response.json(), { error: 'Image not found.' });
      else assert.equal((await sharp(Buffer.from(await response.arrayBuffer())).metadata()).format, 'webp');
      assert.deepEqual(snapshot(), before, label + ' media GET is read-only'); checks++;
    }
  }
  const freshForm = new FormData(); freshForm.set('file', new Blob([original], { type: 'image/png' }), 'synthetic-unreferenced.png');
  const freshUpload = await fetch(origin + '/api/upload', { method: 'POST', headers: { cookie, origin }, body: freshForm });
  assert.equal(freshUpload.status, 200); const fresh = await freshUpload.json();
  await matrix('unreferenced upload', false, fresh);
  await send('/api/projects', 'POST', { ...seed, slug: 'never-published-' + randomUUID(), images: [fresh.url], published: false, homepage: false, featured: false });
  await matrix('never-published draft', false, fresh);
  await matrix('draft after warmed publication', false);
  p = await send('/api/projects', 'POST', { ...p, published: true }); await matrix('published', true);
  for (const path of paths) for (const session of [undefined, cookie]) {
    const before = snapshot(), status = session === cookie || path !== originalUrl ? 200 : 404;
    const response = await fetch(origin + path, { method: 'HEAD', headers: { ...(session ? { cookie: session } : {}), accept: 'image/webp' } });
    assert.equal(response.status, status); headers(response, status); assert.equal((await response.arrayBuffer()).byteLength, 0); assert.deepEqual(snapshot(), before); checks++;
  }
  const shared = await send('/api/projects', 'POST', { ...p, slug: 'shared-' + randomUUID(), revision: undefined });
  p = await send('/api/projects', 'POST', { ...p, published: false }); await matrix('shared published reference', true);
  await send('/api/projects', 'DELETE', { slug: shared.slug, revision: shared.revision }); await matrix('last public reference deleted', false);
  const trashed = db.prepare('SELECT revision FROM projects WHERE slug=?').get(shared.slug);
  await send('/api/projects/restore', 'POST', { slug: shared.slug, revision: trashed.revision }); await matrix('restored drafts', false);
  for (const path of paths) for (const session of [undefined, cookie]) {
    const before = snapshot(); const response = await fetch(origin + path, { method: 'HEAD', headers: session ? { cookie: session } : {} });
    assert.equal(response.status, session === cookie ? 200 : 404); headers(response, response.status); assert.equal((await response.arrayBuffer()).byteLength, 0); assert.deepEqual(snapshot(), before); checks++;
  }
  p = await send('/api/projects', 'POST', { ...p, images: ['/images/synthetic-public.webp'] });
  await matrix('historical references only', false);
  assert.ok(db.prepare('SELECT 1 FROM revisions WHERE slug=?').get(p.slug));

  // Refresh URLs are also bounded; arbitrary storage paths cannot reach the optimizer.
  for (const path of [image.url + '?w=13&q=75', image.url + '?w=640&q=100', image.url + '?w=640&w=750', originalUrl + '?w=640', '/api/media/%2e%2e%2fprivate.original', '/api/media/not-a-key.webp', '/api/media/' + randomUUID() + '.webp']) {
    const before = snapshot(); const r = await fetch(origin + path, { headers: { cookie } });
    assert.ok([400, 404].includes(r.status)); assert.match(r.headers.get('cache-control'), /no-store/);
    assert.ok(!(await r.text()).includes('mediaDir')); assert.deepEqual(snapshot(), before); checks++;
  }
  for (const src of [image.url, image.thumbnail, originalUrl, encodeURIComponent(image.url), origin + image.url, '//' + new URL(origin).host + image.url, '/api/catalog', '/api/media/%2e%2e%2fsecret.original']) {
    const before = snapshot(); const path = '/_next/image?url=' + encodeURIComponent(src) + '&w=640&q=75';
    const r = await fetch(origin + path); assert.equal(r.status, 404, 'Optimizer alias fails closed: ' + src); headers(r, 404); assert.deepEqual(snapshot(), before); checks++;
  }
  const missingKey = randomUUID() + '.webp'; db.prepare('INSERT INTO media VALUES(?,?)').run(missingKey, new Date().toISOString());
  for (const suffix of [missingKey, missingKey.replace('.webp', '-600.webp'), missingKey.replace('.webp', '.original')]) {
    const before = snapshot(), r = await fetch(origin + '/api/media/' + suffix, { headers: { cookie } });
    assert.equal(r.status, 404); headers(r, 404); assert.deepEqual(await r.json(), { error: 'Image not found.' }); assert.deepEqual(snapshot(), before); checks++;
  }
  // Genuinely static public assets still use the ordinary Next optimizer cache.
  for (const format of ['webp', 'avif']) {
    const staticUrl = origin + '/_next/image?url=%2FkrmIconLightMode.png&w=256&q=75';
    // An optimizer cache retained from an earlier day can serve STALE while
    // regenerating. Wait for that background refresh before measuring HIT.
    for (let warmup = 0; warmup < 20; warmup++) {
      const r = await fetch(staticUrl, { headers: { accept: 'image/' + format } });
      await r.arrayBuffer();
      if (r.headers.get('x-nextjs-cache') !== 'STALE') break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await fetch(staticUrl, { headers: { accept: 'image/' + format } });
      assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/' + format); assert.match(r.headers.get('cache-control'), /public/);
      const metadata = await sharp(Buffer.from(await r.arrayBuffer())).metadata();
      assert.equal(metadata.format, format === 'avif' ? 'heif' : format);
      if (format === 'avif') assert.equal(metadata.compression, 'av1');
      if (attempt === 1) assert.equal(r.headers.get('x-nextjs-cache'), 'HIT');
    }
    checks++;
  }
  if (restartBackend) {
    await restartBackend(async () => {
      for (const path of [image.url, image.thumbnail, originalUrl, legacy]) {
        const before = snapshot(), r = await fetch(origin + path, { headers: { cookie } });
        assert.equal(r.status, 503); assert.match(r.headers.get('cache-control'), /no-store/); assert.equal(r.headers.get('cdn-cache-control'), 'no-store');
        assert.deepEqual(await r.json(), { error: 'Image service temporarily unavailable.' }); assert.deepEqual(snapshot(), before); checks++;
      }
    }); await matrix('persistent fixture after backend restart', false); checks++;
    p = await send('/api/projects', 'POST', { ...p, images: [image.url], published: true });
    assert.equal((await fetch(origin + legacy)).status, 200); checks++;
    p = await send('/api/projects', 'POST', { ...p, published: false });
    assert.equal((await fetch(origin + legacy)).status, 404); checks++;
  }
  await send('/api/auth/logout', 'POST');
  for (const path of paths) assert.equal((await fetch(origin + path, { headers: { cookie } })).status, 404);
  checks++;
  console.log(`PASS ${checks} media privacy/cache HTTP checks (real proxy, identical URLs, sessions, sharing, revisions, restart).`);
  return checks;
}
