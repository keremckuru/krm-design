import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openDatabase} from '../src/database.js';
import {createApp} from '../src/app.js';
import {paletteSchema,projectSchema} from '../src/routes/projects.js';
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
});
