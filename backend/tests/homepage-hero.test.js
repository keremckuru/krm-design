import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createClient} from '@libsql/client';
import {openDatabase} from '../src/database.js';
import {localDatabase,remoteDatabase} from '../src/database-adapter.js';
import {createApp} from '../src/app.js';
import {resolveHomepageHero,dailyHeroCandidate} from '../src/homepage-hero.js';
import {heroDay} from '../src/hero-calendar.js';

async function fixture(t,mode='local') {
 const raw=openDatabase(':memory:');
 const base=JSON.parse(raw.prepare('SELECT data FROM projects LIMIT 1').get().data);
 raw.prepare('UPDATE projects SET published=0').run();
 for(const [index,slug] of ['hero-a','hero-b','hero-c'].entries())raw.prepare('INSERT INTO projects(slug,data,published,position,updated) VALUES(?,?,?,?,?)').run(slug,JSON.stringify({...base,slug,title:slug,images:['/images/'+slug+'.webp']}),1,index,new Date().toISOString());
 let db;
 if(mode==='local')db=localDatabase(raw);
 else{
  const client=createClient({url:':memory:'});
  const statements=raw.prepare('SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type DESC').all().map(r=>({sql:r.sql}));
  for(const table of ['projects','settings','meta'])for(const row of raw.prepare('SELECT * FROM '+table).all())statements.push({sql:'INSERT INTO '+table+' VALUES('+Object.keys(row).map(()=>'?').join(',')+')',args:Object.values(row)});
  raw.close();await client.batch(statements,'write');db=remoteDatabase(client);
 }
 t.after(()=>db.close());
 const token='b'.repeat(64),origin='http://localhost:3000';
 await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'hero@example.invalid',Date.now()+60000);
 const app=createApp({db,origin,mediaDir:process.cwd()});
 const call=(path,method='GET',body,owner=true)=>app(new Request(origin+'/api/'+path,{method,headers:{origin,...(owner?{cookie:'krm-session='+token}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));
 return {db,call};
}
const date=value=>new Date(value);
test('Istanbul calendar boundaries include month/year/leap-day transitions',()=>{
 for(const [instant,day] of [['2026-12-13T20:59:59.999Z','2026-12-13'],['2026-12-13T21:00:00.000Z','2026-12-14'],['2026-12-31T21:00:00Z','2027-01-01'],['2028-02-28T21:00:00Z','2028-02-29']])assert.equal(heroDay(date(instant)),day);
});
test('date/identifier selection ignores input order and avoids previous selection when possible',()=>{
 const list=['c','a','b'].map(slug=>({slug}));
 const first=dailyHeroCandidate(list,'2026-12-13');
 assert.deepEqual(first,dailyHeroCandidate([...list].reverse(),'2026-12-13'));
 assert.notEqual(dailyHeroCandidate(list,'2026-12-14',first.slug).slug,first.slug);
 assert.equal(dailyHeroCandidate([first],'2026-12-14',first.slug),first);
 assert.equal(dailyHeroCandidate([],'2026-12-14'),null);
});
for(const mode of ['local','libsql-memory']) {
 test(`${mode}: manual/random/manual persistence restores manual slug without reordering or advancing settings on visits`,async t=>{
  const {db,call}=await fixture(t,mode);
  const initial=await(await call('settings')).json();assert.equal(initial.homepageHeroMode,undefined);
  const order=await db.prepare('SELECT slug,position FROM projects ORDER BY slug').all();
  let response=await call('settings','POST',{...initial,homepageHero:'hero-b'});assert.equal(response.status,200);let saved=await response.json();
  assert.equal((await(await call('homepage-hero','GET',undefined,false)).json()).project.slug,'hero-b');
  response=await call('settings','POST',{...saved,homepageHeroMode:'daily-random'});assert.equal(response.status,200);saved=await response.json();assert.equal(saved.homepageHero,'hero-b');
  const requests=await Promise.all(Array.from({length:8},async()=>{const r=await call('homepage-hero','GET',undefined,false);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');return r.json();}));
  for(const value of requests)assert.deepEqual(value,requests[0]);assert.equal(requests[0].mode,'daily-random');
  assert.deepEqual(await(await call('settings')).json(),saved);
  // Existing clients may omit the new field; that must not silently revert the mode.
  const {homepageHeroMode:ignored,...legacyPayload}=saved;
  response=await call('settings','POST',legacyPayload);assert.equal(response.status,200);saved=await response.json();assert.equal(saved.homepageHeroMode,'daily-random');
  const restarted=createApp({db,origin:'http://localhost:3000',mediaDir:process.cwd()});
  assert.deepEqual(await(await restarted(new Request('http://localhost:3000/api/homepage-hero'))).json(),requests[0]);
  response=await call('settings','POST',{...saved,homepageHeroMode:'manual'});assert.equal(response.status,200);saved=await response.json();
  assert.equal(saved.homepageHero,'hero-b');assert.equal((await(await call('homepage-hero')).json()).project.slug,'hero-b');
  assert.deepEqual(await db.prepare('SELECT slug,position FROM projects ORDER BY slug').all(),order);
  assert.equal((await call('settings','POST',{...saved,homepageHeroMode:'invalid'})).status,400);
  assert.equal((await call('settings','POST',{...saved,homepageHeroMode:'daily-random'},false)).status,401);
 });
 test(`${mode}: daily pin survives insertion/reorder, rotates at Istanbul midnight and never repeats consecutively`,async t=>{
  const {db}=await fixture(t,mode);
  await db.prepare('UPDATE settings SET data=? WHERE id=1').run(JSON.stringify({email:'hero@example.invalid',terms:'',homepageHero:'hero-b',homepageHeroMode:'daily-random'}));
  const first=await resolveHomepageHero(db,date('2026-12-13T00:00:00Z'));
  assert.deepEqual(await resolveHomepageHero(db,date('2026-12-13T20:59:59Z')),first);
  const snapshot=(await db.prepare("SELECT value FROM meta WHERE key='homepageDailyHero'").get()).value;
  await db.prepare('UPDATE projects SET position=-position').run();
  await db.prepare('INSERT INTO projects(slug,data,published,position,updated) VALUES(?,?,?,?,?)').run('hero-new',JSON.stringify({title:'New',images:['/images/new.webp']}),1,200,'2026-12-13');
  assert.deepEqual(await resolveHomepageHero(db,date('2026-12-13T20:00:00Z')),first);
  assert.equal((await db.prepare("SELECT value FROM meta WHERE key='homepageDailyHero'").get()).value,snapshot);
  let previous=first;
  for(let n=0;n<30;n++){
   const next=await resolveHomepageHero(db,new Date(Date.parse('2026-12-13T21:00:00Z')+n*86400000));
   assert.notEqual(next.day,previous.day);assert.notEqual(next.project.slug,previous.project.slug);previous=next;
  }
 });
 test(`${mode}: unpublished/deleted/invalid covers are excluded; unavailable daily picks replaced, singleton and empty pools safe`,async t=>{
  const {db}=await fixture(t,mode);
  await db.prepare('UPDATE settings SET data=? WHERE id=1').run(JSON.stringify({homepageHero:'hero-b',homepageHeroMode:'daily-random'}));
  const now=date('2026-12-13T12:00:00Z');let picked=await resolveHomepageHero(db,now);
  await db.prepare('UPDATE projects SET published=0 WHERE slug=?').run(picked.project.slug);
  const replacement=await resolveHomepageHero(db,now);assert.notEqual(replacement.project.slug,picked.project.slug);
  await db.prepare('UPDATE projects SET deleted=1 WHERE slug=?').run(replacement.project.slug);
  picked=await resolveHomepageHero(db,now);assert(picked.project);
  assert.equal((await resolveHomepageHero(db,date('2026-12-14T12:00:00Z'))).project.slug,picked.project.slug);
  await db.prepare('UPDATE projects SET data=? WHERE slug=?').run(JSON.stringify({title:'Invalid',images:['https://external.example/image.webp']}),picked.project.slug);
  assert.equal((await resolveHomepageHero(db,now)).project,null);
  for(const images of [[],[''],['/api/media/deadbeef.webp']]){
   await db.prepare('UPDATE projects SET data=? WHERE slug=?').run(JSON.stringify({title:'Missing cover',images}),picked.project.slug);
   assert.equal((await resolveHomepageHero(db,now)).project,null);
  }
  await db.prepare('INSERT INTO media VALUES(?,?)').run('abcdefab.webp','2026-12-13');
  await db.prepare('UPDATE projects SET data=? WHERE slug=?').run(JSON.stringify({title:'Registered cover',homepage:false,images:['/api/media/abcdefab.webp']}),picked.project.slug);
  assert.equal((await resolveHomepageHero(db,now)).project.slug,picked.project.slug);
  await db.prepare('UPDATE projects SET published=0 WHERE slug=?').run(picked.project.slug);
  await db.prepare('UPDATE settings SET data=? WHERE id=1').run(JSON.stringify({homepageHero:'hero-b',homepageHeroMode:'manual'}));
  assert.equal((await resolveHomepageHero(db,now)).project,null);
  assert.equal(JSON.parse((await db.prepare('SELECT data FROM settings WHERE id=1').get()).data).homepageHero,'hero-b');
 });
}

test('gallery settings are opt-in for studio clients and private on public reads',async t=>{
 const {call,db}=await fixture(t,'local');
 await db.prepare("UPDATE projects SET data=json_set(data,'$.images',json_array('/images/a.webp','/images/b.webp','/images/c.webp'),'$.homepage',1) WHERE slug='hero-a'").run();
 const studio=await (await call('settings?gallery=1')).json();
 assert.ok(studio.galleryContext.week);
 const gallery={mode:'weekly',locks:['hero-a'],pool:['hero-a'],covers:true,seed:0};
 const saved=await (await call('settings?gallery=1','POST',{...studio,gallery})).json();
 assert.deepEqual(saved.gallery,gallery);
 assert.equal(saved.galleryContext.week,studio.galleryContext.week);
 const visible=await (await call('public-settings','GET',undefined,false)).json();
 assert.equal(visible.gallery,undefined);
 assert.equal(visible.galleryContext,undefined);
 const live=await (await call('homepage-hero','GET',undefined,false)).json();
 assert.deepEqual(live.gallery[0],{slug:'hero-a',cover:0});
 assert.equal((await call('settings','POST',{...saved,gallery:{...gallery,pool:['nonexistent']}})).status,400);
});
