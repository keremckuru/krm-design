import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { createApp } from '../src/app.js';
import { openDatabase, projectFromRow } from '../src/database.js';
import { createLocalMediaStorage, mediaObject } from '../src/media-storage.js';
import { mediaImageUrl, mediaThumbnailUrl } from '../../frontend/lib/media.js';

const origin = 'http://localhost:3000';
const tables = [['projects','slug'],['meta','key'],['revisions','id'],['media','key'],['project_media','slug,key'],['settings','id'],['users','email'],['sessions','token'],['inquiries','id'],['rate_limits','key']];
const snapshot = db => Object.fromEntries(tables.map(([t,k]) => [t, db.prepare(`SELECT * FROM ${t} ORDER BY ${k}`).all()]));

async function fixture(t, options = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'krm-media-privacy-')), mediaDir = join(dir, 'media');
  await mkdir(mediaDir);
  const db = openDatabase(options.persistent ? join(dir, 'portfolio.sqlite') : ':memory:');
  const storage = createLocalMediaStorage(mediaDir);
  const app = createApp({ db, mediaDir, storage: options.storage?.(storage), origin });
  const owner = randomBytes(32).toString('hex'), expired = randomBytes(32).toString('hex'), revoked = randomBytes(32).toString('hex');
  for (const [token, expires] of [[owner,Date.now()+3600000],[expired,Date.now()-1000],[revoked,Date.now()+3600000]]) {
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'), 'synthetic@example.invalid', expires);
  }
  const call = (path, cookie, method = 'GET', data) => app(new Request(origin + path, { method, headers: { ...(cookie ? { cookie } : {}), ...(data ? { 'content-type': 'application/json' } : {}) }, ...(data ? { body: JSON.stringify(data) } : {}) }));
  await call('/api/auth/logout', 'krm-session='+revoked, 'POST');
  const cookie = 'krm-session='+owner;
  const bytes = await sharp({ create: { width: 1000, height: 1600, channels: 3, background: '#52683d' } }).png().toBuffer();
  const form = new FormData(); form.set('file', new Blob([bytes], { type: 'image/png' }), 'synthetic.png');
  const upload = await app(new Request(origin+'/api/upload', { method:'POST', headers:{cookie}, body:form }));
  const image = await upload.json();
  const seed = JSON.parse(db.prepare('SELECT data FROM projects ORDER BY position LIMIT 1').get().data);
  const save = async p => { const r = await call('/api/projects', cookie, 'POST', p); assert.equal(r.status,200); return r.json(); };
  const project = { ...seed, slug:'privacy-fixture', images:[image.url], published:false, homepage:false, featured:false };
  t.after(async () => { if (db.isOpen) db.close(); assert.equal(dirname(resolve(dir)),resolve(tmpdir())); await rm(dir,{recursive:true,force:true}); });
  return { db, dir, mediaDir, storage, app, call, cookie, bytes, image, project, save, upload,
    sessions:[undefined,'krm-session=short','krm-session='+'z'.repeat(64),'krm-session='+randomBytes(32).toString('hex'),'krm-session='+expired,'krm-session='+revoked,cookie] };
}

function noCache(r) {
  assert.match(r.headers.get('cache-control'), /no-store/);
  assert.equal(r.headers.get('cdn-cache-control'),'no-store');
  assert.equal(r.headers.get('surrogate-control'),'no-store');
  assert.equal(r.headers.get('x-content-type-options'),'nosniff');
}

for (const state of ['unreferenced','never-published','published','unpublished','deleted','restored','shared','history-only']) {
  test(`all media variants and session states obey current visibility: ${state}`, async t => {
    const f = await fixture(t); assert.equal(f.upload.status,200);
    let p;
    if (state !== 'unreferenced') p = await f.save({...f.project,published:!['never-published'].includes(state)});
    if (state === 'unpublished' || state === 'shared') p = await f.save({...p,published:false});
    if (state === 'shared') await f.save({...p,slug:'shared-fixture',revision:undefined,published:true});
    if (state === 'history-only') p = await f.save({...p,images:['/images/static.webp'],published:true});
    if (state === 'deleted' || state === 'restored') {
      assert.equal((await f.call('/api/projects',f.cookie,'DELETE',{slug:p.slug,revision:p.revision})).status,200);
      if (state === 'restored') {
        const deleted = projectFromRow(f.db.prepare('SELECT * FROM projects WHERE slug=?').get(p.slug));
        const restored = await f.call('/api/projects/restore',f.cookie,'POST',{slug:p.slug,revision:deleted.revision});
        assert.equal(restored.status,200); assert.equal((await restored.json()).published,false);
      }
    }
    const baseline = snapshot(f.db), listing = await readdir(f.mediaDir);
    const files = [f.image.url,f.image.thumbnail,f.image.original];
    for (const cookie of f.sessions) for (const path of files) for (const method of ['GET','HEAD']) {
      const status = cookie===f.cookie || (['published','shared'].includes(state) && path!==f.image.original) ? 200 : 404;
      const r = await f.call(path,cookie,method); assert.equal(r.status,status,`${state} ${method} ${path}`); noCache(r);
      if(status===200) {
        assert.equal(r.headers.get('content-type'),path===f.image.original?'application/octet-stream':'image/webp');
        assert.equal(r.headers.get('vary'),'Cookie, Accept');
        if(method==='HEAD') assert.equal((await r.arrayBuffer()).byteLength,0);
        else if(path===f.image.original) assert.deepEqual(Buffer.from(await r.arrayBuffer()),f.bytes);
      } else assert.deepEqual(await r.json(),{error:'Image not found.'});
      assert.deepEqual(snapshot(f.db),baseline);
    }
    assert.deepEqual(await readdir(f.mediaDir),listing,'Visibility transitions never delete artwork');
    const key=f.image.url.split('/').pop();
    assert.deepEqual(await readFile(join(f.mediaDir,key.replace('.webp','.original'))),f.bytes);
    if(state==='history-only') assert.ok(f.db.prepare('SELECT 1 FROM revisions WHERE slug=?').get(p.slug));
  });
}

test('private variants are denied before any storage read or Sharp transform', async t => {
  let reads=0;
  const f=await fixture(t,{storage:s=>({...s,read:async name=>{reads++;return s.read(name);}})});
  const before=snapshot(f.db);
  for(const cookie of f.sessions.slice(0,-1)) for(const path of [f.image.url,f.image.thumbnail,f.image.original,f.image.url+'?w=640&q=75']) {
    assert.equal((await f.call(path,cookie)).status,404);
  }
  assert.equal(reads,0);assert.deepEqual(snapshot(f.db),before);
});

test('responsive representations preserve aspect, supported formats and the original files', async t => {
  const f=await fixture(t);await f.save({...f.project,published:true});
  const hashes=await Promise.all((await readdir(f.mediaDir)).sort().map(async n=>createHash('sha256').update(await readFile(join(f.mediaDir,n))).digest('hex')));
  for(const [accept,format] of [['image/webp','webp'],['image/avif,image/webp','avif'],['image/avif;q=0,image/webp','webp']]) {
    const r=await f.app(new Request(origin+f.image.url+'?w=640&q=75',{headers:{accept}}));
    assert.equal(r.status,200);noCache(r);assert.equal(r.headers.get('content-type'),'image/'+format);
    const bytes=Buffer.from(await r.arrayBuffer()),m=await sharp(bytes).metadata();
    assert.deepEqual([m.width,m.height],[640,1024]);
    if(format==='webp') assert.deepEqual(bytes,await sharp((await f.storage.read(f.image.url.split('/').pop())).bytes).rotate().resize(640,undefined,{withoutEnlargement:true}).webp({quality:75}).toBuffer());
  }
  assert.deepEqual(await Promise.all((await readdir(f.mediaDir)).sort().map(async n=>createHash('sha256').update(await readFile(join(f.mediaDir,n))).digest('hex'))),hashes);
});

for(const query of ['?w=13','?w=-1','?w=999999','?w=640&q=100','?w=640&w=750','?w=0640','?w=640&q=75&q=75','?q=75','?path=../secret']) {
  test(`bounded delivery rejects invalid query ${query}`,async t=>{
    const f=await fixture(t),before=snapshot(f.db);
    const r=await f.call(f.image.url+query,f.cookie);assert.equal(r.status,400);noCache(r);assert.deepEqual(snapshot(f.db),before);
  });
}

for(const name of ['..%2fprivate.original','%2e%2e%5cprivate.original','not-a-media-key.webp','abcdef.jpg','abcdef.original/extra','abcdef.webp%00','abcdef-600-600.webp','abcdef.original']) {
  test(`invalid or missing media is generic and read-only: ${name}`,async t=>{
    const f=await fixture(t),before=snapshot(f.db);
    const r=await f.call('/api/media/'+name,f.cookie);assert.equal(r.status,404);noCache(r);assert.deepEqual(await r.json(),{error:'Image not found.'});assert.deepEqual(snapshot(f.db),before);
  });
}

test('missing persisted variants fail closed even for an administrator',async t=>{
  const f=await fixture(t),before=snapshot(f.db);await f.storage.remove(f.image.thumbnail.split('/').pop());
  const r=await f.call(f.image.thumbnail,f.cookie);assert.equal(r.status,404);assert.deepEqual(await r.json(),{error:'Image not found.'});assert.deepEqual(snapshot(f.db),before);
});

test('local object storage cannot escape its root or overwrite an existing object',async t=>{
  const f=await fixture(t),name='abcdef.webp',bytes=Buffer.from('synthetic existing object');
  assert.deepEqual(await f.storage.put(name,bytes),{key:name,size:bytes.length});
  assert.equal(await f.storage.exists(name),true);assert.equal(await f.storage.exists('123456.webp'),false);
  await assert.rejects(f.storage.put(name,Buffer.from('replacement')),e=>e.code==='EEXIST');
  assert.deepEqual((await f.storage.read(name)).bytes,bytes);
  for(const path of ['../abcdef.webp','..\\abcdef.webp','C:/private.webp','/private.webp','abcdef.webp/secret']) {
    await assert.rejects(f.storage.put(path,bytes));await assert.rejects(f.storage.read(path));await assert.rejects(f.storage.remove(path));await assert.rejects(f.storage.exists(path));
  }
  assert.equal(mediaObject('abcdef.webp','original'),'abcdef.original');assert.equal(mediaObject('abcdef.webp','thumbnail'),'abcdef-600.webp');assert.throws(()=>mediaObject('../secret.webp'));
});

for(const failAt of [1,2,3]) {
  test(`storage failure at write ${failAt} cleans only this upload and preserves database state`,async t=>{
    const dir=await mkdtemp(join(tmpdir(),'krm-media-privacy-failure-')),db=openDatabase(':memory:'),storage=createLocalMediaStorage(dir);
    t.after(async()=>{db.close();assert.equal(dirname(resolve(dir)),resolve(tmpdir()));await rm(dir,{recursive:true,force:true});});
    const token=randomBytes(32).toString('hex');db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'synthetic@example.invalid',Date.now()+60000);
    await storage.put('abcdef.original',Buffer.from('pre-existing synthetic owner object'));const before=snapshot(db);let writes=0;
    const app=createApp({db,mediaDir:dir,storage:{...storage,async put(name,bytes){if(++writes===failAt)throw Error('Synthetic storage failure');return storage.put(name,bytes);}}});
    t.mock.method(console,'error',()=>{});
    const form=new FormData();form.set('file',new Blob([await sharp({create:{width:8,height:8,channels:3,background:'#333'}}).png().toBuffer()]),'fixture.png');
    const r=await app(new Request(origin+'/api/upload',{method:'POST',headers:{cookie:'krm-session='+token},body:form}));
    assert.equal(r.status,503);assert.deepEqual(snapshot(db),before);assert.deepEqual(await readdir(dir),['abcdef.original']);
    assert.deepEqual((await storage.read('abcdef.original')).bytes,Buffer.from('pre-existing synthetic owner object'));
  });
}

test('persistent local database and object identifiers survive reopen with the same privacy policy',async t=>{
  const f=await fixture(t,{persistent:true});let p=await f.save({...f.project,published:true});
  assert.equal((await f.call(f.image.url)).status,200);p=await f.save({...p,published:false});f.db.close();
  const reopened=openDatabase(join(f.dir,'portfolio.sqlite'));
  try {
    const app=createApp({db:reopened,mediaDir:f.mediaDir,origin});
    for(const path of [f.image.url,f.image.thumbnail,f.image.original]){
      assert.equal((await app(new Request(origin+path))).status,404);
      assert.equal((await app(new Request(origin+path,{headers:{cookie:f.cookie}}))).status,200);
    }
  } finally { reopened.close(); }
});

test('frontend URL helpers retain static optimization and stable uploaded identifiers',()=>{
  const path='/api/media/abcdef.webp';
  assert.equal(mediaImageUrl(path,640),'/api/media/abcdef-600.webp');
  assert.equal(mediaImageUrl('/images/static.webp'),'/_next/image?url=%2Fimages%2Fstatic.webp&w=1080&q=75');
  assert.equal(mediaThumbnailUrl(path),'/api/media/abcdef-600.webp');assert.equal(mediaThumbnailUrl('/api/media/abcdef-600.webp'),'/api/media/abcdef-600.webp');
  assert.equal(mediaThumbnailUrl('/images/static.webp'),'/images/static.webp');
});


test('render-only uploads obey current publication, restore, shared gallery and historical revocation rules',async t=>{
 const f=await fixture(t);
 let p=await f.save({...f.project,images:['/images/cover.webp'],renderViews:{front:f.image.url},published:false});
 const key=f.image.url.split('/').pop();
 assert(f.db.prepare('SELECT 1 FROM project_media WHERE slug=? AND key=?').get(p.slug,key));
 const publicStatus=async expected=>{
   for(const src of [f.image.url,f.image.thumbnail])assert.equal((await f.call(src,undefined,'GET')).status,expected);
   assert.equal((await f.call(f.image.original,undefined,'GET')).status,404);
 };
 await publicStatus(404);
 p=await f.save({...p,published:true});await publicStatus(200);
 p=await f.save({...p,published:false});await publicStatus(404);
 p=await f.save({...p,published:true});await publicStatus(200);
 const shared=await f.save({...p,slug:'shared-render',revision:undefined,renderViews:null,images:[f.image.url],published:true});
 p=await f.save({...p,renderViews:null});await publicStatus(200);
 await f.save({...shared,published:false});await publicStatus(404);
 assert.equal((await f.call(f.image.original,f.cookie,'GET')).status,200);
 assert(f.db.prepare('SELECT 1 FROM revisions WHERE slug=? AND data LIKE ?').get(p.slug,'%'+key+'%'));
 p=await f.save({...p,renderViews:{back:f.image.url},published:true});await publicStatus(200);
 assert.equal((await f.call('/api/projects',f.cookie,'DELETE',{slug:p.slug,revision:p.revision})).status,200);await publicStatus(404);
 const deleted=projectFromRow(f.db.prepare('SELECT * FROM projects WHERE slug=?').get(p.slug));
 const result=await f.call('/api/projects/restore',f.cookie,'POST',{slug:p.slug,revision:deleted.revision});
 assert.equal(result.status,200);const restored=await result.json();assert.deepEqual(restored.renderViews,{back:f.image.url});assert.equal(restored.published,false);await publicStatus(404);
});
