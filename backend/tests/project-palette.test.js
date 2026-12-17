import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openDatabase} from '../src/database.js';
import {createApp} from '../src/app.js';
import {paletteSchema,projectSchema,mergePalette} from '../src/routes/projects.js';
test('palette contract accepts only normalized six-digit HEX and explicit clear semantics',()=>{
 assert.deepEqual(paletteSchema.parse({primary:'#aBcDeF',secondary:null}),{primary:'#ABCDEF',secondary:null});
 for(const palette of [{primary:'#fff'},{primary:'red'},{secondary:123},{primary:'#gg0000'},{unexpected:'#123456'},[],'#123456'])assert.equal(paletteSchema.safeParse(palette).success,false);
 assert.equal(paletteSchema.safeParse(null).success,true);assert.equal(paletteSchema.safeParse(undefined).success,true);
});
test('POST/partial PATCH preserve, clear, publish, protect revisions and authorize palette metadata',async t=>{
 const db=openDatabase(':memory:');t.after(()=>db.close());const token='d'.repeat(64),origin='http://localhost:3000';db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'palette@example.invalid',Date.now()+60000);
 const app=createApp({db,origin,mediaDir:'/unused-palette-tests'}),call=(path,method,data,auth=true)=>app(new Request(origin+path,{method,headers:{origin,'Content-Type':'application/json',...(auth?{cookie:'krm-session='+token}:{})},...(!['GET','HEAD'].includes(method)?{body:JSON.stringify(data)}:{})}));
 const seed=JSON.parse(db.prepare('SELECT data FROM projects LIMIT 1').get().data);let p={...seed,slug:'palette-fixture',palette:{primary:'#123abc',secondary:'#ffcc00'},published:false};let r=await call('/api/projects','POST',p);assert.equal(r.status,200);p=await r.json();assert.deepEqual(p.palette,{primary:'#123ABC',secondary:'#FFCC00'});
 assert(!(await(await call('/api/catalog','GET')).json()).some(v=>v.slug===p.slug));
 const originalRevision=p.revision;await call('/api/projects/palette-fixture','PATCH',{revision:p.revision,title:'Partial edit',palette:{primary:null}},false).then(r=>assert.equal(r.status,401));
 r=await call('/api/projects/palette-fixture','PATCH',{revision:p.revision,title:'Partial edit'});assert.equal(r.status,200);p=await r.json();assert.equal(p.homepage,true);assert.equal(p.palette.primary,'#123ABC');assert.equal(p.revision,originalRevision+1);
 assert.equal((await call('/api/projects/palette-fixture','PATCH',{revision:originalRevision,palette:null})).status,409);
 assert.equal((await call('/api/projects/palette-fixture','PATCH',{revision:p.revision,palette:{evil:'#123456'}})).status,400);
 r=await call('/api/projects/palette-fixture','PATCH',{revision:p.revision,palette:{primary:null},published:true});p=await r.json();assert.deepEqual(p.palette,{secondary:'#FFCC00'});assert((await(await call('/api/catalog','GET')).json()).some(v=>v.slug===p.slug&&v.palette.secondary==='#FFCC00'));
 const {palette,...without}=p;r=await call('/api/projects','POST',{...without,title:'Old client full save'});p=await r.json();assert.deepEqual(p.palette,{secondary:'#FFCC00'});
 r=await call('/api/projects','POST',{...p,palette:null});p=await r.json();assert.equal(p.palette,undefined);
 r=await call('/api/projects/palette-fixture','PATCH',{revision:p.revision,palette:{primary:'#010203'}});p=await r.json();assert.equal(p.palette.primary,'#010203');
 r=await call('/api/projects/palette-fixture','PATCH',{revision:p.revision,palette:{primary:null}});p=await r.json();assert.equal(p.palette,undefined);
 assert.equal((await call('/api/projects/palette-fixture','PATCH',{palette:{primary:'#123456'}})).status,409);
 assert.equal(projectSchema.safeParse(seed).success,true);
 r=await call('/api/projects/palette-fixture','PATCH',{revision:p.revision,palette:{additional:['#aabbcc','#000000']}});assert.equal(r.status,200);p=await r.json();assert.deepEqual(p.palette.additional,['#AABBCC','#000000']);
 r=await call('/api/projects','POST',{...p,palette:{primary:'#010203'}});assert.equal(r.status,200);p=await r.json();assert.deepEqual(p.palette.additional,['#AABBCC','#000000']);
 const exported=await(await call('/api/admin/archive/export','GET')).json();assert.deepEqual(exported.projects.find(x=>x.slug===p.slug).palette.additional,p.palette.additional);
 r=await call('/api/projects/palette-fixture','PATCH',{revision:p.revision,palette:{additional:[]}});assert.equal(r.status,200);p=await r.json();assert.equal(p.palette.additional,undefined);
});

test('optional extra colours normalize, preserve order, clear explicitly and never change theme accents',async()=>{
 const {projectIdentity}=await import('../../frontend/lib/project-identity.js');const {paletteInputValid}=await import('../../frontend/lib/palette-colours.js');
 const old={primary:'#123ABC',secondary:'#FFCC00'};const next=paletteSchema.parse({additional:['#aabbcc','#123456','#000000']});
 assert.deepEqual(next.additional,['#AABBCC','#123456','#000000']);const extended=mergePalette(old,next);
 assert.deepEqual(mergePalette(extended,{primary:'#FFFFFF'}).additional,next.additional);
 assert.deepEqual(mergePalette(extended,{additional:[]}),old);assert.deepEqual(mergePalette(extended,{additional:null}),old);
 assert.equal(projectIdentity(extended).accent,projectIdentity(old).accent);assert.equal(projectIdentity({additional:['#123456']}).accent,null);
 assert.deepEqual(projectIdentity(extended).colors.map(c=>c.role),['primary','secondary','tertiary','additional-1','additional-2']);
 for(const additional of [['red'],[null],Array(7).fill('#123456'),'#FFFFFF'])assert.equal(paletteSchema.safeParse({additional}).success,false);
 assert.equal(paletteInputValid(extended),true);assert.equal(paletteInputValid({additional:['#fff']}),false);
 const {locales,explicitCopyFor}=await import('../../frontend/lib/translations.js');for(const [locale] of locales)for(const key of ['Tertiary color','Additional color'])assert(explicitCopyFor(key,locale));
});


test('draft recovery preserves ordered additional colours and explicit clearing',async()=>{
 const {recoveryStore,restoreRecovery}=await import('../../frontend/lib/draft-recovery.js');
 const map=new Map(),store=recoveryStore({getItem:key=>map.get(key),setItem:(key,value)=>map.set(key,value)},'qa');
 const saved={slug:'palette-recovery',revision:2,palette:{primary:'#010203',secondary:'#F0F0F0',additional:['#ABCDEF','#FFFFFF']}};
 const edited={...saved,palette:{...saved.palette,additional:['#FFFFFF','#ABCDEF','#123456']}};
 store.write(saved.slug,edited);assert.deepEqual(restoreRecovery(saved,store.read(saved.slug)).palette,edited.palette);
 store.write(saved.slug,{...edited,palette:{...edited.palette,additional:[]}});assert.deepEqual(restoreRecovery(saved,store.read(saved.slug)).palette.additional,[]);
});
