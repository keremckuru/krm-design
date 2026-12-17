import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createClient} from '@libsql/client';
import {openDatabase} from '../src/database.js';
import {localDatabase,remoteDatabase} from '../src/database-adapter.js';
import {createApp} from '../src/app.js';
for(const mode of ['local','libsql-memory'])test(mode+': private social notes are revision guarded, rollback-private, exportable and never duplicated',async t=>{
 const raw=openDatabase(':memory:');let db;
 if(mode==='local')db=localDatabase(raw);else{
  const client=createClient({url:':memory:'});
  const ddl=raw.prepare('SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type DESC').all().map(({sql})=>({sql}));
  for(const table of ['projects','settings','meta','project_identifiers'])for(const row of raw.prepare('SELECT * FROM '+table).all())ddl.push({sql:'INSERT INTO '+table+' VALUES('+Object.keys(row).map(()=>'?').join(',')+')',args:Object.values(row)});
  raw.close();await client.batch(ddl,'write');db=remoteDatabase(client);
 }
 t.after(()=>db.close());
 const token='e'.repeat(64),origin='http://localhost:3000';
 await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'qa@example.invalid',Date.now()+60000);
 const app=createApp({db,origin,mediaDir:process.cwd()});
 async function call(path,method='GET',body,expected=200,owner=true){
  const r=await app(new Request(origin+'/api/'+path,{method,headers:{origin,...(owner?{cookie:'krm-session='+token}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));assert.equal(r.status,expected,await r.clone().text());return r.json();
 }
 let p=(await call('projects')).find(p=>p.slug==='sweden-acne'),slug=p.slug,path='projects/'+slug;
 const notes={caption:'private caption fixture',music:'private music fixture'};
 await call(path,'PATCH',{revision:p.revision,publicationNotes:notes},401,false);
 await call(path,'PATCH',{revision:p.revision,publicationNotes:{caption:'x'.repeat(2201),music:''}},400);
 p=await call(path,'PATCH',{revision:p.revision,publicationNotes:notes});assert.deepEqual(p.publicationNotes,notes);
 assert.deepEqual((await call('projects')).find(x=>x.slug===slug).publicationNotes,notes);
 assert.equal(JSON.parse((await db.prepare('SELECT data FROM projects WHERE slug=?').get(slug)).data).publicationNotes,undefined);
 for(const endpoint of ['catalog','homepage-hero','public-settings']){const res=await call(endpoint,'GET',undefined,200,false);assert(!JSON.stringify(res).includes('private caption fixture'));assert(!JSON.stringify(res).includes('private music fixture'));}
 await call('admin/archive/export','GET',undefined,401,false);
 const exp=await call('admin/archive/export');assert.deepEqual(exp.projects.find(x=>x.slug===slug).publicationNotes,notes);
 await call(path,'PATCH',{revision:p.revision-1,publicationNotes:null},409);
 const {publicationNotes:omitted,...legacy}=p;p=await call('projects','POST',{...legacy,description:'legacy edit'});assert.deepEqual(p.publicationNotes,notes);
 const copy=await call('projects/duplicate','POST',{slug,revision:p.revision});assert.equal(copy.publicationNotes,undefined);
 await call('projects','DELETE',{slug,revision:p.revision});const trash=(await call('projects?trash=1')).find(x=>x.slug===slug);assert.deepEqual(trash.publicationNotes,notes);
 p=await call('projects/restore','POST',{slug,revision:trash.revision});assert.deepEqual(p.publicationNotes,notes);
 p=await call(path,'PATCH',{revision:p.revision,publicationNotes:null});assert.equal(p.publicationNotes,undefined);
 assert.equal(await db.prepare('SELECT value FROM meta WHERE key=?').get('publicationNotes:'+slug),undefined);
});
