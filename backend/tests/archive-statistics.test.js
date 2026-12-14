import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createClient} from '@libsql/client';
import {openDatabase} from '../src/database.js';
import {localDatabase,remoteDatabase} from '../src/database-adapter.js';
import {createApp} from '../src/app.js';
import {calculateArchiveStatistics,createArchiveStatistics,usageWarning} from '../src/archive-statistics.js';
import {readConfig} from '../src/cloud-config.js';

const a='/api/media/aaaa.webp', b='/api/media/bbbb.webp', c='/api/media/cccc.webp';
const row=(slug,data={},published=0,deleted=0)=>({slug,data:JSON.stringify({title:slug,images:[],...data}),published,deleted});
function accounting(){return {
 rows:[row('one',{images:[a,a],country:' Türkiye ',team:'Team',brand:'Nike',contentBlocks:[{category:'Inspiration',images:[{src:a},{src:b}]},{category:'Design Process',images:[{src:b}]}]},1),row('two',{images:[a],country:'türkiye',team:'team',brand:'NIKE'}),row('trash',{images:[b]},1,1),row('missing',{images:[c,'/images/static.webp']})],
 media:[{key:'aaaa.webp'},{key:'bbbb.webp'},{key:'cccc.webp'}],
 objects:[['aaaa.webp',100,'full'],['aaaa-600.webp',10,'thumbnail'],['aaaa.original',200,'original'],['dddd.webp',150,'original-optimized'],['bbbb.webp',200,'full'],['bbbb-600.webp',20,'thumbnail'],['bbbb.original',300,'original'],['eeee.webp',55,'retained'],['ffff.webp',77,'orphan']].map(([key,size,variant])=>({key,size,variant})),
 revisions:[{slug:'historical',data:JSON.stringify({images:['/api/media/eeee.webp']})}],
 meta:[{key:'originalWebp:aaaa.webp',value:JSON.stringify({key:'dddd.webp'})},{key:'storageInventoryVerified',value:'1'}],
};}
test('ledger identity, sharing, retained originals, role overlap, history and unknown bytes are accounted accurately',()=>{
 const input=accounting(),snapshot=JSON.stringify(input),result=calculateArchiveStatistics(input);
 assert.equal(JSON.stringify(input),snapshot);
 assert.deepEqual(result.archive,{totalProjects:4,activeProjects:3,published:1,drafts:2,trashed:1,designs:null,designCounts:{confirmed:0,recorded:0,unknown:3},uniqueImages:4,uploadedImages:3,countries:1,teams:1,brands:1});
 const storage=result.storage;
 assert.equal(storage.trackedBytes,1112);assert.equal(storage.trackedFiles,9);assert.equal(storage.imagesMissingMetadata,1);assert.equal(storage.untrackedStaticImages,1);
 assert.equal(storage.averageImageBytes,150);assert.equal(storage.largestFile.bytes,300);
 assert.equal(storage.galleryBytes,980);assert.equal(storage.inspirationBytes,980);assert.equal(storage.otherContentBytes,520);assert.equal(storage.sharedRoleBytes,980);
 assert.equal(storage.historyOnlyBytes,55);assert.equal(storage.unreferencedBytes,77);assert.equal(storage.unreferencedFiles,1);
 const one=result.projects.find(p=>p.slug==='one');assert.equal(one.images,2);assert.equal(one.galleryImages,1);assert.equal(one.inspirationImages,2);assert.equal(one.otherImages,1);
 assert.equal(one.associated.bytes,980);assert.equal(one.sharedBytes,980);assert.equal(one.exclusiveBytes,0);assert.equal(one.coverBytes,100);assert.equal(one.largestImage.bytes,200);
 const missing=result.projects.find(p=>p.slug==='missing');assert.equal(missing.associated.complete,false);assert.equal(missing.associated.bytes,0);assert.equal(missing.associated.missingObjects,3);assert.equal(missing.associated.untrackedImages,1);assert.equal(missing.coverBytes,null);
 const withoutCopy=calculateArchiveStatistics({...input,rows:input.rows.filter(p=>p.slug!=='two')});assert.equal(withoutCopy.storage.trackedBytes,storage.trackedBytes);assert.equal(withoutCopy.projects.find(p=>p.slug==='one').exclusiveBytes,460);
});
test('empty inventory and missing metadata are not invented as measurements',()=>{
 const result=calculateArchiveStatistics({rows:[row('legacy',{images:['/images/legacy.webp',a]})],media:[{key:'aaaa.webp'}],objects:[],revisions:[],meta:[]});
 assert.equal(result.storage.trackedBytes,0);assert.equal(result.storage.inventoryVerified,false);assert.equal(result.storage.averageImageBytes,null);assert.equal(result.storage.largestFile,null);assert.equal(result.projects[0].associated.complete,false);
});
test('informational warning boundaries and validated opt-in configuration',()=>{
 for(const [bytes,level] of [[0,'normal'],[74,'normal'],[75,'approaching'],[89,'approaching'],[90,'high'],[99,'high'],[100,'reached'],[101,'reached']])assert.equal(usageWarning(bytes,100).level,level);
 assert.equal(usageWarning(100,null).level,'unavailable');assert.equal(usageWarning(90,100,[50,80,100]).level,'high');
 const config=readConfig({APP_ENV:'local',ARCHIVE_MEDIA_WARNING_LIMIT_BYTES:'1000',ARCHIVE_WARNING_PERCENTAGES:'50,80,100'});
 assert.equal(config.statisticsMediaLimit,1000);assert.deepEqual(config.statisticsWarningPercentages,[50,80,100]);assert.equal(readConfig({APP_ENV:'local'}).statisticsMediaLimit,null);
 for(const value of ['0,90,100','90,75,100','75,90','75,90,101','nan,90,100'])assert.throws(()=>readConfig({APP_ENV:'local',ARCHIVE_WARNING_PERCENTAGES:value}));
 assert.throws(()=>readConfig({APP_ENV:'local',ARCHIVE_MEDIA_WARNING_LIMIT_BYTES:'-1'}));
});

async function fixture(t,mode){
 const raw=openDatabase(':memory:');let db;
 if(mode==='local')db=localDatabase(raw);
 else {const client=createClient({url:':memory:'});const statements=raw.prepare('SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type DESC').all().map(r=>({sql:r.sql}));for(const table of ['projects','settings','meta'])for(const r of raw.prepare('SELECT * FROM '+table).all())statements.push({sql:'INSERT INTO '+table+' VALUES('+Object.keys(r).map(()=>'?').join(',')+')',args:Object.values(r)});raw.close();await client.batch(statements,'write');db=remoteDatabase(client);}
 t.after(()=>db.close());return db;
}
for(const mode of ['local','libsql-memory']) {
 test(`${mode}: authenticated cached snapshots, no storage calls, no writes, no secrets or fabricated provider metrics`,async t=>{
  const db=await fixture(t,mode),token='c'.repeat(64),origin='http://localhost:3000';
  await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'owner@example.invalid',Date.now()+60000);
  const forbidden=()=>assert.fail('Statistics must never access object storage');
  const app=createApp({db,origin,storage:{mode:'r2',usage:{get:2,head:1,secret:'never-expose'},read:forbidden,exists:forbidden,list:forbidden,remove:forbidden,put:forbidden},config:{storageMode:'r2',statisticsMediaLimit:100,r2:{accessKeyId:'secret-credential'}}});
  const request=(auth=true,path='admin/statistics',method='GET')=>app(new Request(origin+'/api/'+path,{method,headers:auth?{cookie:'krm-session='+token,origin}:{}}));
  for(const [path,method] of [['admin/statistics','GET'],['admin/statistics?refresh=1','GET'],['admin/statistics/future','GET'],['admin/statistics','POST']])assert.equal((await request(false,path,method)).status,401);
  const before=await db.prepare('SELECT key,value FROM meta ORDER BY key').all();
  const first=await request();assert.equal(first.status,200);assert.equal(first.headers.get('cache-control'),'no-store');const report=await first.json();
  assert.equal(report.archive.activeProjects,6);assert.equal(report.archive.published,6);assert.equal(report.infrastructure.r2BucketBytes,null);assert.equal(report.infrastructure.providerLimits,null);assert.equal(report.infrastructure.providerOperations,null);
  assert.equal(report.infrastructure.databaseAllocatedBytes===null,mode!=='local');assert.deepEqual(report.infrastructure.operationsSinceStart.storage,{get:2,head:1});assert(!JSON.stringify(report).includes('secret-credential'));assert(!JSON.stringify(report).includes('never-expose'));
  await db.prepare("UPDATE projects SET deleted=1,published=0 WHERE slug='fenerbahce-adidas'").run();
  assert.deepEqual(await(await request()).json(),report);assert.deepEqual(await(await request(true,'admin/statistics?refresh=1')).json(),report);
  assert.deepEqual(await db.prepare('SELECT key,value FROM meta ORDER BY key').all(),before);
  assert.equal((await request(true,'admin/statistics','POST')).status,404);
 });
 test(`${mode}: coalesced collection, bounded manual refresh, expiry and failed-refresh recovery`,async t=>{
  const db=await fixture(t,mode);let now=Date.now(),authenticated=0;
  let unavailable=false;
  const instrumented={...db,prepare(sql){if(unavailable&&sql.includes('SELECT slug,data,published'))throw Error('Synthetic database outage');return db.prepare(sql);}};
  const module=createArchiveStatistics({db:instrumented,auth:{requireAdmin:async()=>{authenticated++;}},json:value=>value,clock:()=>now});
  const req=force=>new Request('http://localhost/api/admin/statistics'+(force?'?refresh=1':''));
  const reports=await Promise.all(Array.from({length:8},()=>module.get(req())));for(const report of reports)assert.equal(report,reports[0]);assert.equal(authenticated,8);
  await db.prepare("UPDATE projects SET deleted=1,published=0 WHERE slug='fenerbahce-adidas'").run();
  now+=29999;assert.equal((await module.get(req(true))).archive.activeProjects,6);
  now++;assert.equal((await module.get(req(true))).archive.activeProjects,5);
  await db.prepare("UPDATE projects SET deleted=1,published=0 WHERE slug='galatasaray-nike'").run();
  now+=300000;assert.equal((await module.get(req())).archive.activeProjects,4);
  assert.equal((await module.get(req())).archive.trashed,2);
  now+=300000;unavailable=true;await assert.rejects(module.get(req()),/Synthetic database outage/);
  unavailable=false;assert.equal((await module.get(req())).archive.activeProjects,4);
 });
 test(`${mode}: actual duplication and trash preserve unique ledger bytes and associated sharing`,async t=>{
  const db=await fixture(t,mode),token='d'.repeat(64),origin='http://localhost:3000';
  await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'owner@example.invalid',Date.now()+60000);
  await db.prepare('INSERT INTO media VALUES(?,?)').run('aaaa.webp','2026-12-13');
  for(const [key,size,variant] of [['aaaa.webp',100,'full'],['aaaa-600.webp',10,'thumbnail'],['aaaa.original',200,'original']])await db.prepare('INSERT INTO storage_objects VALUES(?,?,?,?)').run(key,size,'a'.repeat(64),variant);
  const app=createApp({db,origin,mediaDir:process.cwd()});
  const call=(path,method='GET',body)=>app(new Request(origin+'/api/'+path,{method,headers:{cookie:'krm-session='+token,origin,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));
  const p=(await(await call('projects')).json())[0];let response=await call('projects','POST',{...p,images:[a],originalSlug:p.slug});assert.equal(response.status,200);const saved=await response.json();
  let now=Date.now();const module=createArchiveStatistics({db,auth:{requireAdmin:async()=>{}},json:value=>value,clock:()=>now});const req=new Request(origin+'/api/admin/statistics?refresh=1');
  const before=await module.get(req);response=await call('projects/duplicate','POST',{slug:saved.slug,revision:saved.revision});assert.equal(response.status,200);const copy=await response.json();now+=30000;
  const after=await module.get(req);assert.equal(after.storage.trackedBytes,310);assert.equal(after.storage.trackedBytes,before.storage.trackedBytes);assert.equal(after.storage.trackedFiles,3);assert.equal(after.archive.uniqueImages,before.archive.uniqueImages);
  for(const slug of [saved.slug,copy.slug]){const item=after.projects.find(p=>p.slug===slug);assert.equal(item.associated.bytes,310);assert.equal(item.exclusiveBytes,0);assert.equal(item.sharedBytes,310);}
  response=await call('projects','DELETE',{slug:copy.slug,revision:copy.revision});assert.equal(response.status,200);now+=30000;const trashed=await module.get(req);assert.equal(trashed.storage.trackedBytes,310);assert.equal(trashed.archive.trashed,1);assert.equal(trashed.projects.find(p=>p.slug===copy.slug).deleted,true);
 });
}
