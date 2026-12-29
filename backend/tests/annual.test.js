import test from 'node:test';
import assert from 'node:assert/strict';
import {annual} from '../src/routes/annual.js';
import {openDatabase} from '../src/database.js';
import {localDatabase} from '../src/database-adapter.js';
import {chapters} from '../../frontend/lib/annual.js';

test('annual is opt-in, year scoped, revision protected and filters hidden work even after publication',async t=>{
 const db=localDatabase(openDatabase(':memory:'));t.after(()=>db.close());
 const deps={db,json:a=>a,auth:{requireAdmin:req=>{if(!req.auth)throw Error('private');}},parseBody:req=>req.body,fail:n=>{throw Error(String(n));}};
 const get=(admin=false,body,auth=true)=>annual({method:body?'POST':'GET',auth,body},'2026',admin,deps);
 await db.prepare('UPDATE projects SET published=0').run();
 for(const [slug,designDate] of [['a','2026-01'],['b','2026'],['c','2025'],['d',null]]){
   await db.prepare('INSERT INTO projects(slug,data,published,position,updated) VALUES(?,?,1,1,?)').run(slug,JSON.stringify({title:slug,designDate,year:'2026',country:'Türkiye',brand:'Nike',team:'Club',images:['/images/a.webp']}),'now');
 }
 await db.prepare('INSERT INTO analytics_days(day,data) VALUES(?,?)').run('2026-12-28',JSON.stringify({'/projects/a|desktop|direct':12,'/projects/c|desktop|direct':50}));
 await assert.rejects(get(),/404/);
 await assert.rejects(get(true,null,false),/private/);
 const save={revision:0,publish:true,picks:['a']};
 await assert.rejects(get(true,{...save,picks:['c']}),/409/);
 await get(true,save);
 await assert.rejects(get(true,save),/409/);
 const report=await get();
 assert.deepEqual(report.projects.map(p=>p.slug),['a','b']);
 assert.deepEqual(report.popular.slugs,['a']);
 const pages=chapters(report);
 assert.ok(!pages.some(p=>p.id==='colors'));
 assert.equal(pages.find(p=>p.id==='timeline').items.length,1);
 await db.prepare("UPDATE projects SET published=0 WHERE slug='a'").run();
 const hidden=await get();assert.deepEqual(hidden.picks,[]);assert.deepEqual(hidden.popular.slugs,[]);
 await get(true,{revision:1,publish:false,picks:[]});
 await assert.rejects(get(),/404/);
});
