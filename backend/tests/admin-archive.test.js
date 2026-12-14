import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createClient} from '@libsql/client';
import {openDatabase} from '../src/database.js';
import {localDatabase,remoteDatabase} from '../src/database-adapter.js';
import {createApp} from '../src/app.js';
import {archiveProjects} from '../../frontend/lib/admin-archive.js';

test('archive search and deterministic date/title sorting stay independent of portfolio order',()=>{
 const list=[{slug:'z',title:'Zulu',team:'Team',country:'Sweden',brand:'Nike',kind:'Club',published:true,createdAt:'2026-01-01'}, {slug:'a',title:'Alpha',country:'Türkiye',brand:'adidas',kind:'National',published:false,createdAt:'2026-02-01'}, {slug:'legacy',title:'Legacy',published:true}];
 for(const q of ['zulu','TEAM','sweden','nike'])assert.deepEqual(archiveProjects(list,q,'All','All','Newest').map(p=>p.slug),['z']);
 assert.deepEqual(archiveProjects(list,'','All','All','Newest').map(p=>p.slug),['a','z','legacy']);
 assert.deepEqual(archiveProjects(list,'','All','All','Oldest').map(p=>p.slug),['z','a','legacy']);
 assert.deepEqual(archiveProjects(list,'','All','All','A–Z').map(p=>p.slug),['a','legacy','z']);
 assert.deepEqual(archiveProjects(list,'','All','All','Z–A').map(p=>p.slug),['z','legacy','a']);
 assert.equal(archiveProjects(list,'','National','Draft','Newest').length,1);
 assert.deepEqual(list.map(p=>p.slug),['z','a','legacy']);
});

for(const mode of ['local','libsql-memory'])test(`${mode}: independent hero, immutable creation, safe duplication, metadata and gallery persistence`,async t=>{
 const raw=openDatabase(':memory:');let db;
 if(mode==='local')db=localDatabase(raw);
 else{
  const client=createClient({url:':memory:'});
  const statements=raw.prepare('SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type DESC').all().map(r=>({sql:r.sql}));
  for(const table of ['projects','settings','meta'])for(const row of raw.prepare('SELECT * FROM '+table).all())statements.push({sql:'INSERT INTO '+table+' VALUES('+Object.keys(row).map(()=>'?').join(',')+')',args:Object.values(row)});
  raw.close();await client.batch(statements,'write');db=remoteDatabase(client);
 }
 t.after(()=>db.close());
 const token='a'.repeat(64),origin='http://localhost:3000';
 await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'owner@example.invalid',Date.now()+60000);
 const app=createApp({db,origin,mediaDir:process.cwd()});
 async function call(path,method='GET',body,expected=200,owner=true){const res=await app(new Request(origin+'/api/'+path,{method,headers:{origin,...(owner?{cookie:'krm-session='+token}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));assert.equal(res.status,expected,await res.clone().text());return res.json();}
 await call('projects/duplicate','POST',{slug:'fenerbahce-adidas',revision:1},401,false);
 const settings=await call('settings');assert.equal(settings.homepageHero,'fenerbahce-adidas');
 let list=await call('projects');const source=list[0];
 source.description='  lowercase opening.\nintentional line\n\n\n  body with  spaces.\n\nclosing.  ';
 // Simulate existing metadata not represented by current editing fields.
 const key='abcdefab.webp';await db.prepare('INSERT INTO media VALUES(?,?)').run(key,new Date().toISOString());
 const original={...source,translations:{tr:{title:'Özgün başlık'}},images:['/api/media/'+key,'/images/second.webp'],palette:{primary:'#123456'},contentBlocks:[{heading:'Inspiration',images:[{src:'/api/media/'+key,alt:'Original'}]}]};
 await db.prepare('UPDATE projects SET data=? WHERE slug=?').run(JSON.stringify(original),source.slug);
 const saved=await call('projects','POST',{...source,images:original.images,palette:original.palette,contentBlocks:original.contentBlocks,originalSlug:source.slug});
 assert.deepEqual(saved.translations,original.translations);assert.equal(saved.createdAt,undefined);
 assert.equal(saved.description,source.description);
 assert.equal((await call('projects')).find(p=>p.slug===saved.slug).description,source.description);
 const copy=await call('projects/duplicate','POST',{slug:saved.slug,revision:saved.revision});
 assert.notEqual(copy.slug,saved.slug);assert.equal(copy.published,false);assert.equal(copy.featured,false);assert(Number.isFinite(Date.parse(copy.createdAt)));assert.deepEqual(copy.translations,original.translations);assert.deepEqual(copy.images,saved.images);assert.deepEqual(copy.contentBlocks,saved.contentBlocks);assert.deepEqual(copy.palette,saved.palette);
 assert.equal((await db.prepare('SELECT * FROM project_media WHERE key=?').all(key)).length,2);
 const changed=await call('projects','POST',{...copy,title:'Edited copy',images:[...copy.images].reverse(),createdAt:'1900-01-01',originalSlug:copy.slug});
 assert.equal(changed.createdAt,copy.createdAt);assert.deepEqual(changed.images,[...copy.images].reverse());
 assert.equal((await call('projects')).find(p=>p.slug===saved.slug).title,saved.title);
 const copy2=await call('projects/duplicate','POST',{slug:saved.slug,revision:saved.revision});assert.notEqual(copy2.slug,copy.slug);
 await call('projects/duplicate','POST',{slug:saved.slug,revision:1},409);
 await call('projects','DELETE',{slug:copy.slug,revision:changed.revision});
 assert(await db.prepare('SELECT 1 FROM project_media WHERE slug=? AND key=?').get(saved.slug,key));assert(await db.prepare('SELECT 1 FROM media WHERE key=?').get(key));
 const before=await call('projects');const orderBefore=before.map(p=>p.slug);
 const hero=before.find(p=>p.published&&p.slug!==settings.homepageHero);
 const updatedSettings=await call('settings','POST',{...settings,homepageHero:hero.slug});
 assert.deepEqual((await call('projects')).map(p=>p.slug),orderBefore);
 const response=await app(new Request(origin+'/api/projects',{headers:{cookie:'krm-session='+token}}));const orderRevision=Number(response.headers.get('X-Order-Revision'));
 await call('projects','PATCH',{slugs:[...orderBefore].reverse(),orderRevision});assert.equal((await call('public-settings')).homepageHero,hero.slug);
 await call('settings','POST',{...updatedSettings,homepageHero:copy2.slug},400);
 await call('settings','POST',{...settings,homepageHero:hero.slug},409);
 await call('projects','DELETE',{slug:hero.slug,revision:hero.revision});assert.equal((await call('catalog')).some(p=>p.slug===hero.slug),false);assert.equal((await call('public-settings')).homepageHero,hero.slug);
 const {revision,...newProject}=saved;const created=await call('projects','POST',{...newProject,slug:'new-archive-project',published:false});assert(Number.isFinite(Date.parse(created.createdAt)));
});
