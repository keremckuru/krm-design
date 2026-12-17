import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openDatabase} from '../src/database.js';
import {createClient} from '@libsql/client';
import {localDatabase,remoteDatabase} from '../src/database-adapter.js';
import {createApp} from '../src/app.js';
import {recoveryStore} from '../../frontend/lib/draft-recovery.js';
import {archiveProjects} from '../../frontend/lib/admin-archive.js';
import {publicMediaSQL} from '../../workers/media/authorization.js';
for(const mode of ['local','libsql-memory'])test(mode+': schedule is durable, private until a due read, revision guarded and canceled on lifecycle actions',async t=>{
 const raw=openDatabase(':memory:');let db;
 if(mode==='local')db=localDatabase(raw);
 else{
   const client=createClient({url:':memory:'});
   const ddl=raw.prepare('SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type DESC').all().map(({sql})=>({sql}));
   for(const table of ['projects','settings','meta','project_identifiers'])for(const row of raw.prepare('SELECT * FROM '+table).all())ddl.push({sql:'INSERT INTO '+table+' VALUES('+Object.keys(row).map(()=>'?').join(',')+')',args:Object.values(row)});
   raw.close();await client.batch(ddl,'write');db=remoteDatabase(client);
 }
 t.after(()=>db.close());
 const token='a'.repeat(64),origin='http://localhost:3000';
 await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'qa@example.invalid',Date.now()+60000);
 let now=new Date('2027-01-01T08:00:00.000Z');
 const at='2027-01-01T09:00:00.000Z',future='2027-01-02T09:00:00.000Z';
 const app=createApp({db,origin,mediaDir:process.cwd(),clock:()=>now});
 async function call(path,method='GET',body,expected=200,owner=true){
  const res=await app(new Request(origin+'/api/'+path,{method,headers:{origin,...(owner?{cookie:'krm-session='+token}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));
  assert.equal(res.status,expected,await res.clone().text());return res.json();
 }
 const seed=(await call('projects')).find(p=>p.slug==='sweden-acne');
 let p=await call('projects/duplicate','POST',{slug:seed.slug,revision:seed.revision});
 const path='projects/'+p.slug,slug=p.slug;
 await call(path,'PATCH',{revision:p.revision,scheduledAt:at},401,false);
 await call(path,'PATCH',{revision:p.revision,scheduledAt:'2026-12-31T00:00:00.000Z'},400);
 await call(path,'PATCH',{revision:p.revision,published:true,scheduledAt:at},400);
 p=await call(path,'PATCH',{revision:p.revision,scheduledAt:at});
 assert.equal(p.published,false);assert.equal(p.scheduledAt,at);
 assert.equal((await db.prepare('SELECT published FROM projects WHERE slug=?').get(slug)).published,0);
 assert(!(await call('catalog','GET',undefined,200,false)).some(x=>x.slug===slug));
 const copy=await call('projects/duplicate','POST',{slug,revision:p.revision});assert.equal(copy.scheduledAt,undefined);assert.equal(copy.published,false);
 await call(path,'PATCH',{revision:p.revision-1,scheduledAt:null},409);
 p=await call(path,'PATCH',{revision:p.revision,description:'Scheduled edit'});
 assert.equal(p.scheduledAt,at);
 const {scheduledAt:omitted,...legacy}=p;
 p=await call('projects','POST',{...legacy,originalSlug:slug,description:'Legacy client edit'});
 assert.equal(p.scheduledAt,at);
 now=new Date(Date.parse(at)-1);
 assert(!(await call('catalog','GET',undefined,200,false)).some(x=>x.slug===slug));
 now=new Date(at);
 // The owner may still have the editor open when the scheduled instant arrives.
 await call(path,'PATCH',{revision:p.revision,scheduledAt:'2026-12-30T09:00:00.000Z'},400);
 p=await call(path,'PATCH',{revision:p.revision,description:'Edit exactly at due time'});
 assert.equal(p.scheduledAt,at);assert.equal(p.published,false);
 const {scheduledAt:dueOmitted,...dueLegacy}=p;
 p=await call('projects','POST',{...dueLegacy,originalSlug:slug,description:'Legacy edit at due time'});
 assert.equal(p.scheduledAt,at);assert.equal(p.published,false);
 const due=(await call('catalog','GET',undefined,200,false)).find(x=>x.slug===slug);
 assert.equal(due.published,true);assert.equal(due.scheduledAt,undefined);assert.equal(due.revision,p.revision+1);
 const again=(await call('catalog','GET',undefined,200,false)).find(x=>x.slug===slug);assert.equal(again.revision,due.revision);
 await call(path,'PATCH',{revision:p.revision,scheduledAt:null},409);
 p=await call(path,'PATCH',{revision:due.revision,published:false,scheduledAt:future});
 assert.equal(p.scheduledAt,future);
 p=await call(path,'PATCH',{revision:p.revision,published:false});assert.equal(p.scheduledAt,undefined);
 p=await call(path,'PATCH',{revision:p.revision,scheduledAt:future});
 await call('projects','DELETE',{slug,revision:p.revision});
 const trashed=(await call('projects?trash=1')).find(x=>x.slug===slug);assert.equal(trashed.scheduledAt,undefined);
 p=await call('projects/restore','POST',{slug,revision:trashed.revision});assert.equal(p.scheduledAt,undefined);assert.equal(p.published,false);
});
test('scheduled drafts have a separate filter and preserve a nullable recovery value',()=>{
 const rows=[{slug:'a',published:false,scheduledAt:'2027-01-01T09:00:00.000Z'},{slug:'b',published:false},{slug:'c',published:true}];
 assert.deepEqual(archiveProjects(rows,'','All','Scheduled','Portfolio order').map(p=>p.slug),['a']);
 assert.deepEqual(archiveProjects(rows,'','All','Draft','Portfolio order').map(p=>p.slug),['b']);
 const map=new Map(),store=recoveryStore({getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)},'qa');
 store.write('a',{...rows[0],revision:1});assert.equal(store.read('a').project.scheduledAt,rows[0].scheduledAt);
 store.write('a',{...rows[0],scheduledAt:null});assert.equal(store.read('a').project.scheduledAt,null);
});

test('scheduled media remains private on backend and Worker until one durable publication transition',async t=>{
 const db=openDatabase(':memory:');t.after(()=>db.close());
 const token='b'.repeat(64),origin='http://localhost:3000';
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'qa@example.invalid',Date.now()+60000);
 let now=new Date('2027-01-01T08:00:00.000Z');
 const at='2027-01-01T09:00:00.000Z',key='abcdef.webp',thumb='abcdef-600.webp',original='abcdef.original',bytes=Buffer.from('isolated media payload');
 const hash=createHash('sha256').update(bytes).digest('hex');
 db.prepare('INSERT INTO media VALUES(?,?)').run(key,now.toISOString());
 for(const [name,variant] of [[key,'full'],[thumb,'thumbnail'],[original,'original']])db.prepare('INSERT INTO storage_objects(key,size,sha256,variant) VALUES(?,?,?,?)').run(name,bytes.length,hash,variant);
 let storageReads=0;
 const storage={mode:'local',read:async name=>{storageReads++;return {key:name,bytes,size:bytes.length};},exists:async()=>true};
 const app=createApp({db,origin,mediaDir:process.cwd(),storage,clock:()=>now});
 const call=(path,method='GET',body,owner=false)=>app(new Request(origin+'/api/'+path,{method,headers:{origin,...(owner?{cookie:'krm-session='+token}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));
 const seed=JSON.parse(db.prepare('SELECT data FROM projects ORDER BY position LIMIT 1').get().data);
 const r=await call('projects','POST',{...seed,slug:'scheduled-media-private',images:['/api/media/'+key],renderViews:null,contentBlocks:null,published:false,featured:false,scheduledAt:at},true);
 assert.equal(r.status,200,await r.clone().text());
 let p=await r.json();
 function workerAuthorized(name){return db.prepare(publicMediaSQL).get(name,key,name===thumb?'thumbnail':'full');}
 for(const name of [key,thumb,original])for(const method of ['GET','HEAD'])assert.equal((await call('media/'+name,method)).status,404);
 assert.equal(storageReads,0);assert.equal(workerAuthorized(key),undefined);assert.equal(workerAuthorized(thumb),undefined);
 assert.equal((await call('media/'+key,'GET',undefined,true)).status,200);
 now=new Date(at);
 // A raw asset URL is not a publication trigger. Both paths fail closed until activation.
 assert.equal((await call('media/'+key)).status,404);assert.equal(workerAuthorized(key),undefined);
 const [catalog,hero]=await Promise.all([call('catalog'),call('homepage-hero')]);
 assert.equal(catalog.status,200);assert.equal(hero.status,200);
 const due=(await catalog.json()).find(x=>x.slug===p.slug);
 assert.equal(due.published,true);assert.equal(due.scheduledAt,undefined);assert.equal(due.revision,p.revision+1);
 for(const name of [key,thumb]){assert.equal((await call('media/'+name)).status,200);assert.ok(workerAuthorized(name));}
 assert.equal((await call('media/'+original)).status,404);
 const off=await call('projects/'+p.slug,'PATCH',{revision:due.revision,published:false},true);assert.equal(off.status,200);
 assert.equal((await call('media/'+key)).status,404);assert.equal(workerAuthorized(key),undefined);
});
