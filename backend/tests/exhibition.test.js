import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openDatabase} from '../src/database.js';
import {localDatabase} from '../src/database-adapter.js';
import {createApp} from '../src/app.js';
import {resolveExhibition,exploreSelection,exhibitionChoices,portfolioCollections} from '../../frontend/lib/exhibition.js';
test('curated order, publication safety, disabled and insufficient collections',()=>{
 const projects=['a','b','c','d','e'].map(slug=>({slug,published:true,images:['/images/'+slug+'.webp']}));
 const config={enabled:true,title:'Nordic study',description:'',slugs:['d','b','a','c']};
 assert.deepEqual(resolveExhibition(config,projects).projects.map(p=>p.slug),config.slugs);
 assert.equal(resolveExhibition({...config,enabled:false},projects),null);
 assert.equal(resolveExhibition(config,projects.map(p=>p.slug==='a'?{...p,published:false}:p)),null);
 assert.equal(exploreSelection(projects,2,'a',2).selected.slug,'c');
 assert.equal(exploreSelection(projects,2,'d',2).selected.slug,'d');
});
test('owner-only settings preserve exhibition on legacy saves and public output fails closed',async t=>{
 const db=localDatabase(openDatabase(':memory:'));t.after(()=>db.close());
 const token='e'.repeat(64),origin='http://localhost:3000';
 await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'qa@example.invalid',Date.now()+60000);
 const app=createApp({db,origin,mediaDir:process.cwd()});
 const call=(path,method='GET',body,owner=true)=>app(new Request(origin+'/api/'+path,{method,headers:{origin,...(owner?{cookie:'krm-session='+token}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));
 let settings=await(await call('settings')).json();const projects=await(await call('catalog')).json(),slugs=projects.slice(0,4).map(p=>p.slug);
 const exhibition={enabled:true,title:'Test exhibition',description:'Four works',slugs};
 let r=await call('settings','POST',{...settings,exhibition},false);assert.equal(r.status,401);
 r=await call('settings','POST',{...settings,exhibition:{...exhibition,slugs:[slugs[0],slugs[0],...slugs.slice(1)]}});assert.equal(r.status,400);
 r=await call('settings','POST',{...settings,exhibition});assert.equal(r.status,200,await r.clone().text());settings=await r.json();
 assert.deepEqual((await(await call('public-settings','GET',undefined,false)).json()).exhibition,exhibition);
 const {exhibition:omitted,...legacy}=settings;r=await call('settings','POST',legacy);assert.equal(r.status,200);settings=await r.json();assert.deepEqual(settings.exhibition,exhibition);
 await db.prepare('UPDATE projects SET published=0 WHERE slug=?').run(slugs[0]);
 assert.equal((await(await call('public-settings','GET',undefined,false)).json()).exhibition,undefined);
 r=await call('settings','POST',{...settings,exhibition:{...exhibition,enabled:false}});assert.equal(r.status,200);settings=await r.json();assert.equal(settings.exhibition.enabled,false);
 r=await call('settings','POST',{...settings,exhibition:null});assert.equal(r.status,200);
 assert.equal((await(await call('public-settings','GET',undefined,false)).json()).exhibition,undefined);
});

test('admin collection choices use explicit kit membership, alphabetical project order and publication safety',()=>{
 const id='12345678-1234-4123-8123-123456789abc',kitCollection={id,title:'Nordic kits',role:'home'};
 const project=(title,slug,extra={})=>({title,slug,published:true,images:['/cover.webp'],kitCollection,...extra});
 const {eligible,groups}=exhibitionChoices([project('Zebra','z'),project('alpha','a'),project('Draft','d',{published:false}),project('Deleted','x',{deleted:true}),project('No cover','n',{images:[]}),project('Beta','b',{kitCollection:null})]);
 assert.deepEqual(eligible.map(p=>p.slug),['a','b','z']);
 assert.deepEqual(groups.map(g=>g.title),['Nordic kits']);
 assert.deepEqual(groups[0].members.map(p=>p.slug),['a','z']);
});

test('portfolio collections retain the curated order and expose only published kit sets with two or more members',()=>{
 const id='12345678-1234-4123-8123-123456789abc',other='22345678-1234-4123-8123-123456789abc';
 const p=(slug,role,extra={})=>({slug,title:slug,published:true,images:['/cover.webp'],kitCollection:{id,title:'Nordic kits',role},...extra});
 const projects=[p('away','away'),p('home','home'),p('draft','third',{published:false}),p('single','home',{kitCollection:{id:other,title:'Single',role:'home'}}),p('a','home',{kitCollection:null}),p('b','home',{kitCollection:null})];
 const config={enabled:true,title:'Selection',slugs:['a','away','b','home']};
 const sets=portfolioCollections(config,projects);
 assert.deepEqual(sets.map(c=>c.id),['featured',id]);
 assert.deepEqual(sets[0].projects.map(p=>p.slug),config.slugs);
 assert.deepEqual(sets[1].projects.map(p=>p.slug),['home','away']);
 assert.deepEqual(portfolioCollections({...config,enabled:false},projects).map(c=>c.id),[id]);
});
