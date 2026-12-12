import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openDatabase} from '../src/database.js';
import {createApp} from '../src/app.js';
import {instagramPostUrl} from '../src/project-content.js';
import {projectSchema} from '../src/routes/projects.js';

test('dimension metadata is optional, bounded and restricted to authorized image path shapes',t=>{
 const db=openDatabase(':memory:');t.after(()=>db.close());const seed=JSON.parse(db.prepare('SELECT data FROM projects LIMIT 1').get().data),src=seed.images[0];
 assert(projectSchema.safeParse({...seed,imageDimensions:{[src]:{width:720,height:1080}}}).success);
 for(const imageDimensions of [{[src]:{width:0,height:5}},{[src]:{width:4,height:50000}},{'https://evil.invalid/image.jpg':{width:4,height:5}},{[src]:{width:4,height:5,extra:true}}])assert(!projectSchema.safeParse({...seed,imageDimensions}).success);
});
test('Instagram post URL exact origin/path validation and tracking-free normalization',()=>{
 for(const value of ['https://www.instagram.com/p/abc_123/?igsh=tracking','https://instagram.com/reel/A-b'])assert(instagramPostUrl(value));
 for(const value of ['http://instagram.com/p/abc','https://instagram.com.evil/p/abc','https://evil@instagram.com/p/abc','https://instagram.com:444/p/abc','javascript:alert(1)','https://instagram.com/user','https://instagram.com/p/a/extra','https://instagram.com/p/%2e%2e/','https://instagram.com/reel/'])assert.equal(instagramPostUrl(value),null,value);
 assert.equal(instagramPostUrl('https://instagram.com/p/abc?igsh=secret'),'https://www.instagram.com/p/abc/');
 assert.equal(instagramPostUrl('https://www.instagram.com/share/IW7Bg7XCh'),'https://www.instagram.com/share/IW7Bg7XCh/');
 for(const value of ['https://instagram.com/share/','https://instagram.com/share/token/extra','https://instagram.com/share/a%2fb','https://instagram.com.evil/share/token','https://user:pass@instagram.com/share/token','http://instagram.com/share/token','https://instagram.com:444/share/token'])assert.equal(instagramPostUrl(value),null,value);
});
test('optional JSON content preserve/clear/reorder, revisions, media references and publish boundaries',async t=>{
 const db=openDatabase(':memory:');t.after(()=>db.close());const token='e'.repeat(64),origin='http://localhost:3000';db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'content@example.invalid',Date.now()+60000);const key='11111111-1111-1111-1111-111111111111.webp';db.prepare('INSERT INTO media VALUES(?,?)').run(key,'2026-12-12');const src='/api/media/'+key;
 const app=createApp({db,origin,mediaDir:'/unused-content-tests'}),call=(path,method,data,auth=true)=>app(new Request(origin+path,{method,headers:{origin,'Content-Type':'application/json',...(auth?{cookie:'krm-session='+token}:{})},...(!['GET','HEAD'].includes(method)?{body:JSON.stringify(data)}:{})}));
 const seed=JSON.parse(db.prepare('SELECT data FROM projects LIMIT 1').get().data),blocks=[{heading:'Inspiration',description:'Authored\ntext',category:'Custom',images:[{src,alt:'Detail'}]},{images:[{src,decorative:true}]}];let r=await call('/api/projects','POST',{...seed,slug:'content-fixture',published:false,contentBlocks:blocks,instagramUrl:'https://instagram.com/reel/abc/'});assert.equal(r.status,200);let p=await r.json();assert(db.prepare('SELECT 1 FROM project_media WHERE slug=? AND key=?').get(p.slug,key));assert(!(await(await call('/api/catalog','GET')).json()).some(v=>v.slug===p.slug));
 const patch=data=>call('/api/projects/'+p.slug,'PATCH',{revision:p.revision,...data});assert.equal((await call('/api/projects/'+p.slug,'PATCH',{revision:p.revision,contentBlocks:[]},false)).status,401);assert.equal((await patch({contentBlocks:[{images:[]}]})).status,400);assert.equal((await patch({contentBlocks:[{images:[{src:'/api/media/'+key+'.original'}]}]})).status,400);assert.equal((await patch({contentBlocks:[{images:[{src}],evil:true}]})).status,400);
 const snapshots=db.prepare('SELECT COUNT(*) AS n FROM revisions').get().n;assert.equal((await patch({contentBlocks:[{images:[{src:'/api/media/22222222-2222-2222-2222-222222222222.webp'}]}]})).status,400);assert.equal(db.prepare('SELECT revision FROM projects WHERE slug=?').get(p.slug).revision,p.revision);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM revisions').get().n,snapshots);assert(db.prepare('SELECT 1 FROM project_media WHERE slug=? AND key=?').get(p.slug,key));
 r=await patch({title:'Partial'});p=await r.json();assert.deepEqual(p.contentBlocks,blocks);assert(p.instagramUrl);const revision=p.revision;
 r=await patch({contentBlocks:[...blocks].reverse(),published:true});p=await r.json();assert.equal(p.contentBlocks[1].heading,'Inspiration');assert((await(await call('/api/catalog','GET')).json()).some(v=>v.slug===p.slug&&v.contentBlocks.length===2));assert.equal((await call('/api/projects/'+p.slug,'PATCH',{revision,contentBlocks:[]})).status,409);
 const {contentBlocks,instagramUrl,...legacy}=p;r=await call('/api/projects','POST',legacy);p=await r.json();assert.equal(p.contentBlocks.length,2);assert(p.instagramUrl);
 r=await patch({contentBlocks:[],instagramUrl:null});p=await r.json();assert.deepEqual(p.contentBlocks,[]);assert.equal(p.instagramUrl,undefined);assert(!db.prepare('SELECT 1 FROM project_media WHERE slug=? AND key=?').get(p.slug,key));
 r=await patch({images:[...p.images,src],contentBlocks:blocks,imageDimensions:{[src]:{width:720,height:1080}}});p=await r.json();
 r=await patch({contentBlocks:[]});p=await r.json();assert(db.prepare('SELECT 1 FROM project_media WHERE slug=? AND key=?').get(p.slug,key),'clearing a block cannot revoke media still used by the main gallery');
 const {imageDimensions,...legacyWithoutDimensions}=p;r=await call('/api/projects','POST',legacyWithoutDimensions);p=await r.json();assert.deepEqual(p.imageDimensions,imageDimensions,'old full saves retain optional dimensions');
 r=await patch({images:p.images.filter(image=>image!==src)});p=await r.json();assert(!db.prepare('SELECT 1 FROM project_media WHERE slug=? AND key=?').get(p.slug,key));
});
