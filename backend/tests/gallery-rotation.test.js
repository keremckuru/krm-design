import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase} from '../src/database.js';
import {localDatabase} from '../src/database-adapter.js';
import {weekOf,weeklyGallery,galleryContext,validateGallery} from '../src/gallery-rotation.js';
import {defaults,rotation,galleryProjects} from '../../frontend/lib/gallery-rotation.js';

const projects=Array.from({length:24},(_,i)=>({
 slug:'proj-'+i,team:'team-'+i,country:'country-'+Math.floor(i/4),kind:i%2?'Club':'National',
 images:['a','b','c'],createdAt:'2026-12-'+String(i+1).padStart(2,'0')
}));
const monday=new Date('2027-01-03T21:00:00Z');
const week=weekOf(monday);

test('weekly locks, pool, balance, eligibility, manual restore and cover order',()=>{
 assert.equal(weekOf(new Date(+monday-1)),week-1);
 const list=[...projects,{...projects[0],slug:'draft',published:false},{...projects[0],slug:'short',images:['a']},{...projects[1],slug:'hidden',homepage:false}];
 const value={...defaults,pool:list.slice(0,16).map(p=>p.slug).concat(['draft','short','hidden']),locks:['proj-0']};
 const result=rotation(list,value,{week,popular:['proj-4'],history:{'proj-0':{week:week-1,cover:0}}});
 assert.equal(result[0].slug,'proj-0');
 assert.equal(result[1].slug,'proj-15');
 assert.equal(result[2].slug,'proj-4');
 const selected=galleryProjects(list,result);
 assert.equal(selected.length,6);
 assert.equal(selected.filter(p=>p.kind==='Club').length,3);
 assert.ok(selected.every(p=>projects.includes(projects.find(q=>q.slug===p.slug))&&value.pool.includes(p.slug)));
 for(const p of selected)assert.ok(selected.filter(q=>q.country===p.country).length<=2);
 assert.deepEqual(selected[0].images,['b','a','c']);
 assert.deepEqual(projects[0].images,['a','b','c']);
 assert.deepEqual(galleryProjects(list,null),projects.slice(0,6));
 const same=rotation(projects.map(p=>({...p,team:'same'})),defaults,{week});
 assert.equal(same.filter(Boolean).length,1);
});

test('weekly opener prefers a featured project without overriding locks, exclusions or the previous week',()=>{
 const list=projects.map((p,i)=>({...p,featured:i===8}));
 const first=rotation(list,defaults,{week,popular:['proj-4']});
 assert.deepEqual(first.slice(0,3).map(p=>p.slug),['proj-8','proj-23','proj-4']);
 assert.equal(rotation(list,{...defaults,locks:['proj-1']},{week})[0].slug,'proj-1');
 const next=rotation(list,defaults,{week:week+1,history:{'proj-8':{week,cover:0}}});
 assert.ok(!next.some(p=>p?.slug==='proj-8'));
 const limited=rotation(list,{...defaults,pool:['proj-2','proj-6']},{week});
 assert.equal(galleryProjects(list,limited).length,2);
 assert.ok(!limited.some(p=>p?.slug==='proj-8'));
});

test('gallery survives new uploads, repairs unpublishing and rotates at the Istanbul week boundary',async t=>{
 const db=localDatabase(openDatabase(':memory:'));
 t.after(()=>db.close());
 await db.prepare('UPDATE projects SET published=0').run();
 const insert=p=>db.prepare('INSERT INTO projects(slug,data,published,position,updated) VALUES(?,?,1,0,?)').run(p.slug,JSON.stringify(p),monday.toISOString());
 for(const p of projects.slice(0,20))await insert({...p,featured:p.slug==='proj-9'});
 await db.prepare('INSERT INTO analytics_days(day,data) VALUES(?,?)').run('2027-01-01',JSON.stringify({'/projects/proj-6|desktop|direct':15}));
 const get=now=>db.transaction(()=>weeklyGallery(db,now,true));
 const first=await get(monday);
 assert.equal(first[0].slug,'proj-9');
 assert.equal((await galleryContext(db,monday,true)).popular[0],'proj-6');
 await insert(projects[23]);
 assert.deepEqual(await get(monday),first);
 await db.prepare('UPDATE projects SET published=0 WHERE slug=?').run(first[2].slug);
 const repaired=await get(monday);
 assert.notEqual(repaired[2].slug,first[2].slug);
 assert.equal(repaired[0].slug,first[0].slug);
 const next=await get(new Date(+monday+7*86400000));
 assert.ok(next.every(p=>!repaired.some(q=>q.slug===p.slug)));
 await assert.rejects(validateGallery(db,{...defaults,pool:[first[2].slug]},null,()=>{throw Error('invalid');}),/invalid/);
});