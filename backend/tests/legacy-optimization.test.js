import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,readFile,writeFile,rm,readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { openDatabase } from '../src/database.js';
import { localDatabase } from '../src/database-adapter.js';
import { createLocalMediaStorage,mediaObject } from '../src/media-storage.js';
import { makeBackup,verifyBackup,inventory } from '../src/migration.js';
import { digest } from '../src/r2-storage.js';
import { createApp } from '../src/app.js';
import { createClient } from '@libsql/client';
import { remoteDatabase } from '../src/database-adapter.js';
import { downloadOriginal } from '../../frontend/lib/transfers.js';
import { planLegacyOptimization,loadLegacyPlan,applyLegacyOptimization,reconcileLegacyOptimization,rollbackLegacyOptimization,cleanupLegacyLocal,originalMappingKey } from '../src/legacy-optimization.js';

async function fixture(t) {
  const root=await mkdtemp(join(tmpdir(),'krm-legacy-synthetic-')),resources=[];
  t.after(async()=>{resources.forEach(db=>db.close());await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:100});});
  const source=join(root,'source');await mkdir(source);
  const raw=openDatabase(join(source,'portfolio.sqlite'));
  const key='abcdef.webp',sourceStorage=createLocalMediaStorage(join(source,'media'));
  const bytes=await sharp({create:{width:3000,height:1200,channels:4,background:{r:20,g:70,b:100,alpha:.5}}}).png().toBuffer();
  for(const [variant,width] of [['original',null],['full',1800],['thumbnail',600]])await sourceStorage.put(mediaObject(key,variant),width?await sharp(bytes).resize({width}).webp({quality:88}).toBuffer():bytes);
  raw.prepare('INSERT INTO media VALUES(?,?)').run(key,'synthetic-created');
  const project=raw.prepare('SELECT * FROM projects LIMIT 1').get();
  raw.prepare('INSERT INTO project_media VALUES(?,?)').run(project.slug,key);raw.close();
  const archive=join(root,'archive');await makeBackup(source,archive,{writesPaused:true});
  const planDir=join(root,'plan'),plan=await planLegacyOptimization(archive,planDir);
  const target=join(root,'working'),manifest=await makeBackup(archive,target,{writesPaused:true});
  const targetRaw=openDatabase(join(target,'portfolio.sqlite')),db=localDatabase(targetRaw);resources.push(db);
  for(const object of manifest.objects)await db.prepare('INSERT INTO storage_objects VALUES(?,?,?,?)').run(object.key,object.size,object.sha256,object.variant);
  await db.prepare("INSERT INTO meta VALUES('storageInventoryVerified','1')").run();
  const storage=createLocalMediaStorage(join(target,'media'));
  return {root,archive,planDir,plan,target,db,storage,key,bytes,manifest};
}
const apply=f=>applyLegacyOptimization({...f,apply:true});
test('dry-run plan respects policy, alpha, no enlargement and does not switch or overwrite',async t=>{
  const f=await fixture(t);assert.equal(f.plan.entries.length,1);
  const entry=f.plan.entries[0];assert.equal(entry.output.width,2400);assert.equal(entry.output.height,960);assert.equal(entry.output.alpha,true);
  const before=await f.db.prepare('SELECT * FROM meta').all();
  assert.equal((await applyLegacyOptimization({...f})).mode,'dry-run');
  assert.deepEqual(await f.db.prepare('SELECT * FROM meta').all(),before);
  assert.deepEqual((await f.storage.read(entry.input.key)).bytes,f.bytes);await verifyBackup(f.archive);
  assert.equal((await loadLegacyPlan(f.planDir)).id,f.plan.id);
  await assert.rejects(planLegacyOptimization(f.archive,join(f.archive,'unsafe-plan')),/separate/);
});
test('verified switch preserves associations/URLs/variants and counts BOTH old and new objects',async t=>{
  const f=await fixture(t),before=await f.db.prepare('SELECT * FROM project_media').all();
  await apply(f);const entry=f.plan.entries[0];
  assert.deepEqual(await f.db.prepare('SELECT * FROM project_media').all(),before);
  assert.equal((await f.db.prepare('SELECT COUNT(*) AS n FROM storage_objects').get()).n,4);
  assert.equal((await f.db.prepare('SELECT SUM(size) AS n FROM storage_objects').get()).n,f.manifest.bytes+entry.output.size);
  for(const v of entry.variants)assert.equal(digest((await f.storage.read(v.key)).bytes),v.sha256);
  assert.equal((await reconcileLegacyOptimization(f)).verified,true);
  const current=await inventory(join(f.target,'portfolio.sqlite'),join(f.target,'media'));assert.equal(current.objects.length,4);assert.equal(current.orphans.length,0);
  const token='a'.repeat(64),hash=createHash('sha256').update(token).digest('hex');
  await f.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash,'synthetic@example.invalid',Date.now()+60000);
  const app=createApp({db:f.db,storage:f.storage});const url='http://localhost:3000/api/media/'+mediaObject(f.key,'original');
  assert.equal((await app(new Request(url))).status,404);
  assert.equal((await app(new Request('http://localhost:3000/api/media/'+entry.output.key))).status,404);
  const response=await app(new Request(url,{headers:{cookie:'krm-session='+token}}));
  assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/webp');assert.match(response.headers.get('content-disposition'),/original\.webp/);
  assert.equal(digest(Buffer.from(await response.arrayBuffer())),entry.output.sha256);
});
test('interrupted object write retains old reference and reservation; resume verifies and commits once',async t=>{
  const f=await fixture(t);let once=true;
  const storage={...f.storage,put:async(...args)=>{const r=await f.storage.put(...args);if(once){once=false;throw Object.assign(Error('timeout'),{ambiguous:true});}return r;}};
  await assert.rejects(applyLegacyOptimization({...f,storage,apply:true}));
  assert.equal(await f.db.prepare('SELECT value FROM meta WHERE key=?').get(originalMappingKey(f.key)),undefined);
  assert.equal((await f.db.prepare('SELECT COUNT(*) AS n FROM storage_reservations').get()).n,1);
  assert.equal((await reconcileLegacyOptimization(f)).retainedPendingObjects,1);
  await apply(f);await apply(f);
  assert.equal((await f.db.prepare('SELECT COUNT(*) AS n FROM storage_objects').get()).n,4);
  assert.equal((await f.db.prepare('SELECT COUNT(*) AS n FROM storage_reservations').get()).n,0);
});
test('unexpected collision stops without metadata switch or old-object deletion',async t=>{
  const f=await fixture(t);await f.storage.put(f.plan.entries[0].output.key,Buffer.from('collision'));
  await assert.rejects(apply(f),/checksum/);assert.equal(await f.db.prepare('SELECT value FROM meta WHERE key=?').get(originalMappingKey(f.key)),undefined);
  assert.deepEqual((await f.storage.read(mediaObject(f.key,'original'))).bytes,f.bytes);
});
test('staging corruption and budget overflow fail before switching',async t=>{
  const f=await fixture(t);await assert.rejects(applyLegacyOptimization({...f,apply:true,budget:1}),/budget/);
  await writeFile(join(f.planDir,f.plan.entries[0].output.key),'damaged');await assert.rejects(apply(f),/Staged checksum/);
  assert.equal(await f.db.prepare('SELECT value FROM meta WHERE key=?').get(originalMappingKey(f.key)),undefined);
});
test('ambiguous successful commit resumes from authoritative mapping, not progress file',async t=>{
  const f=await fixture(t);let transactions=0;
  const db={...f.db,transaction:async fn=>{const result=await f.db.transaction(fn);if(++transactions===3)throw Object.assign(Error('commit timeout'),{ambiguous:true});return result;}};
  await assert.rejects(applyLegacyOptimization({...f,db,apply:true}));await apply(f);
  assert.equal((await reconcileLegacyOptimization(f)).verified,true);
});
test('rollback restores protected legacy download without deleting optimized objects or ledger',async t=>{
  const f=await fixture(t);await apply(f);await rollbackLegacyOptimization(f);
  assert.equal(await f.db.prepare('SELECT value FROM meta WHERE key=?').get(originalMappingKey(f.key)),undefined);
  assert.equal((await f.db.prepare('SELECT COUNT(*) AS n FROM storage_objects').get()).n,4);
  assert.equal((await readdir(join(f.target,'media'))).length,4);await verifyBackup(f.archive);
});
test('destination identity drift fails before object creation',async t=>{
  const f=await fixture(t);await f.db.prepare('UPDATE projects SET revision=revision+1').run();await assert.rejects(apply(f),/identity differs/);
  assert.equal(await f.storage.exists(f.plan.entries[0].output.key),false);
});
test('optional local cleanup verifies replacements/archive, repairs accounting and keeps backups restorable',async t=>{
  const f=await fixture(t);await apply(f);
  await assert.rejects(cleanupLegacyLocal({...f,storage:{...f.storage,mode:'r2'}}),/Remote cleanup/);
  await cleanupLegacyLocal(f);await cleanupLegacyLocal(f);
  assert.equal((await f.db.prepare('SELECT COUNT(*) AS n FROM storage_objects').get()).n,3);
  const check=await reconcileLegacyOptimization(f);assert.equal(check.verified,true);assert.equal(check.cleanedOriginals,1);
  const after=await inventory(join(f.target,'portfolio.sqlite'),join(f.target,'media'));assert.equal(after.missing.length,0);assert.equal(after.objects.length,3);
  await makeBackup(f.target,join(f.root,'after-cleanup-backup'),{writesPaused:true});await verifyBackup(join(f.root,'after-cleanup-backup'));await verifyBackup(f.archive);
});
test('incorrect stored MIME blocks the switch and retains legacy download',async t=>{
  const f=await fixture(t);const storage={...f.storage,mode:'r2',read:async key=>({...await f.storage.read(key),contentType:'image/png'})};
  await assert.rejects(applyLegacyOptimization({...f,storage,apply:true}),/MIME mismatch/);
  assert.equal(await f.db.prepare('SELECT value FROM meta WHERE key=?').get(originalMappingKey(f.key)),undefined);
});
test('real libSQL in-memory driver preserves atomic batched switch and row identity',async t=>{
  const f=await fixture(t),client=createClient({url:':memory:'});t.after(()=>client.close());
  const schema=await f.db.prepare("SELECT name,type,sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type DESC").all();
  const statements=schema.map(row=>({sql:row.sql}));
  for(const table of schema.filter(row=>row.type==='table'))for(const row of await f.db.prepare(`SELECT * FROM ${table.name}`).all())statements.push({sql:`INSERT INTO ${table.name} VALUES(${Object.keys(row).map(()=>'?').join(',')})`,args:Object.values(row)});
  await client.batch(statements,'write');const db=remoteDatabase(client);
  await applyLegacyOptimization({...f,db,apply:true});assert.equal((await reconcileLegacyOptimization({...f,db})).verified,true);
});
test('download client honors optimized .webp filename and preserves legacy fallback',async t=>{
  const oldFetch=globalThis.fetch,oldDocument=globalThis.document;
  t.after(()=>{globalThis.fetch=oldFetch;globalThis.document=oldDocument;});
  for(const optimized of [true,false]) {
    let filename;
    globalThis.document={createElement:()=>({click(){filename=this.download;}})};
    globalThis.fetch=async(_url,options)=>options?.method==='POST'?Response.json({url:'http://fixture.invalid/download',token:'synthetic'}):new Response('bytes',{headers:optimized?{'Content-Disposition':'attachment; filename="abcdef-original.webp"'}:{}});
    await downloadOriginal('/api/media/abcdef.webp');assert.equal(filename,optimized?'abcdef-original.webp':'abcdef.original');
  }
});
