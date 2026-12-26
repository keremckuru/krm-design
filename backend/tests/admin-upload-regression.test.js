import {sortedFiles} from '../../frontend/lib/studio-tools.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { translate } from '../../frontend/lib/translations.js';
import {setRenderSide} from '../../frontend/lib/render-views.js';
import {kitCollectionError} from '../../frontend/lib/kit-collections.js';
import {paletteInputValid} from '../../frontend/lib/palette-colours.js';
const t = source => translate(source,'en');

const source = await readFile(new URL('../../frontend/components/admin-panel.jsx', import.meta.url), 'utf8');
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
// Execute the actual component handler: a helper-only test missed its free-variable
// regression. No JSX transpiler or duplicate implementation is needed here.
function handler(name) {
  const signature='    async function '+name;
  const start=source.indexOf(signature);assert(start>=0);
  const bodyStart=source.indexOf('{',start)+1;
  const end=name.startsWith('upload')?source.indexOf('    return <main',start):source.indexOf('    // Keyboard Shortcuts',start);
  const body=source.slice(bodyStart,end);return new AsyncFunction('deps','with(deps){'+body.slice(0,body.lastIndexOf('}'))+'}');
}
const uploadHandler=handler('upload(files, blockIndex=null)');
const file=(name,bytes=name)=>({name,type:'image/png',size:100,arrayBuffer:async()=>new TextEncoder().encode(bytes).buffer});
function context(project={images:[]}) {
 const state={sortedFiles,setRenderSide,p:project,busy:false,files:[],blockIndex:null,uploadLock:{current:false},uploadedFiles:{current:new Map()},failed:null,progress:null,message:'',count:0,
 setBusy:v=>state.busy=v,setMsg:v=>state.message=v,setP:fn=>state.p=fn(state.p),setFailedUploads:v=>state.failed=v,setUploadState:v=>state.progress=v,
 optimizeArtwork:async f=>f,uploadArtwork:async(f,progress)=>{state.count++;progress(50);return {url:'/api/media/'+state.count+'.webp',width:600,height:900};}};
 return state;
}
test('uploads report completion and content-deduplicate across repeated and renamed selections',async()=>{
 const state=context();state.files=[file('a'),file('b'),file('renamed','a')];await uploadHandler(state);
 assert.equal(state.p.images.length,2);assert.equal(state.count,2);assert.equal(state.progress.completed,3);assert.equal(state.busy,false);
 state.files=[file('a')];await uploadHandler(state);assert.equal(state.count,2);assert.equal(state.p.images.length,2);
});
test('partial upload failure retains previews and retries only remaining files',async()=>{
 const state=context();let attempts=0;state.files=[file('a'),file('b')];state.uploadArtwork=async()=>{if(++attempts===2)throw Error('Synthetic failure');return {url:'/api/media/'+attempts+'.webp'};};await uploadHandler(state);
 assert.equal(state.p.images.length,1);assert.equal(state.failed.files.length,1);assert.match(state.message,/Synthetic failure/);assert.equal(state.busy,false);assert.equal(state.uploadLock.current,false);
 state.files=state.failed.files;await uploadHandler(state);assert.equal(state.p.images.length,2);assert.equal(state.failed,null);
});
test('block uploads preserve gallery, hero metadata and completed dimensions on failure',async()=>{
 const state=context({title:'Fixture',images:['/images/cover.webp'],featured:true,contentBlocks:[{images:[]}]});state.blockIndex=0;state.files=[file('a'),file('b')];let n=0;state.uploadArtwork=async()=>{if(++n===2)throw Error('Interrupted');return {url:'/api/media/block.webp',width:600,height:900};};await uploadHandler(state);
 assert.deepEqual(state.p.images,['/images/cover.webp']);assert.equal(state.p.featured,true);assert.equal(state.p.contentBlocks[0].images.length,1);assert.deepEqual(state.p.imageDimensions['/api/media/block.webp'],{width:600,height:900});assert.equal(state.failed.blockIndex,0);
});
test('render uploads replace only the chosen side, share confirmed files, retain the old render after failure and retry the same slot',async()=>{
 const state=context({images:['/images/cover.webp'],renderViews:{front:'/api/media/abc.webp',back:'/api/media/def.webp'},featured:true});
 state.blockIndex='front';state.files=[file('new-front')];await uploadHandler(state);
 assert.deepEqual(state.p.renderViews,{front:'/api/media/1.webp',back:'/api/media/def.webp'});
 assert.deepEqual(state.p.images,['/images/cover.webp']);assert.equal(state.p.featured,true);
 assert.deepEqual(state.p.imageDimensions['/api/media/1.webp'],{width:600,height:900});
 state.blockIndex='back';state.files=[file('renamed','new-front')];await uploadHandler(state);
 assert.equal(state.count,1);assert.equal(state.p.renderViews.back,state.p.renderViews.front);
 state.blockIndex='back';state.files=[file('replacement')];const upload=state.uploadArtwork;state.uploadArtwork=async()=>{throw Error('Interrupted');};await uploadHandler(state);
 assert.equal(state.p.renderViews.back,'/api/media/1.webp');assert.equal(state.failed.blockIndex,'back');assert.equal(state.failed.files.length,1);
 state.uploadArtwork=upload;state.files=state.failed.files;await uploadHandler(state);
 assert.equal(state.p.renderViews.back,'/api/media/2.webp');assert.equal(state.p.renderViews.front,'/api/media/1.webp');
});
test('same-tick concurrent saves submit once and rejected saves retain confirmed state',async()=>{
 const save=handler('save(advance=false)');let requests=0;const forbidden=()=>assert.fail('Failed save mutated confirmed state');
 const state={busy:false,saveLock:{current:false},uploadLock:{current:false},p:{slug:'new',images:[]},original:'',saving:false,setSaving:v=>state.saving=v,setSaveState:()=>{},setBusy:v=>state.busy=v,setMsg:v=>state.message=v,t,kitCollectionError,paletteInputValid,
 fetch:async()=>{requests++;return {};},readResponse:async()=>{throw Error('Check required fields.');},resetProject:forbidden,setP:forbidden,setSaved:forbidden,setOriginal:forbidden,fingerprint:forbidden,load:forbidden};
 await Promise.all([save(state),save(state)]);assert.equal(requests,1);assert.match(state.message,/Save failed or unconfirmed/);assert.equal(state.busy,false);assert.equal(state.saveLock.current,false);assert.equal(state.saving,false);
});
test('invalid kit collection is rejected before any save request, then corrected edits can retry',async()=>{
 const save=handler('save(advance=false)');let requests=0;
 const state={busy:false,saveLock:{current:false},uploadLock:{current:false},p:{slug:'new',images:[],kitCollection:{id:'wrong',title:'',role:''}},original:'',setSaving:()=>{},setSaveState:()=>{},setBusy:v=>state.busy=v,setMsg:v=>state.message=v,t,kitCollectionError,paletteInputValid,
   fetch:async()=>{requests++;return {};},readResponse:async()=>{throw Error('Check required fields.');}};
 await save(state);assert.equal(requests,0);assert.equal(state.message,'Select a valid kit collection.');assert.equal(state.saveLock.current,false);
 state.p.kitCollection=null;await save(state);assert.equal(requests,1);assert.equal(state.saveLock.current,false);
});
test('public preview link depends on confirmed published state, never the unsaved checkbox', () => {
  const expression=source.match(/const publishedProject = (.+);/)[1];
  const select=new Function('list','original','return '+expression);
  assert.equal(select([],''),undefined);
  assert.equal(select([{slug:'draft',published:false}],'draft'),undefined);
  assert.equal(select([{slug:'live',published:true}],'live').slug,'live');
  assert.match(source,/\{publishedProject && <a className="preview-link"/);
});
test('local transfer proxy forwards one-use authorization only on exact transfer endpoints', async () => {
  const route=await readFile(new URL('../../frontend/app/api/[...path]/route.js',import.meta.url),'utf8');
  const definition=route.slice(route.indexOf('async function proxy('),route.lastIndexOf('export {'));
  let forwarded;
  const proxy=new Function('backendBase','fetch','revalidatePath',definition+'; return proxy;')(
    ()=> 'http://127.0.0.1:4056',async (_url,options)=>{forwarded=options.headers;return Response.json({ok:true});},()=>{});
  for(const path of [['transfers','upload'],['transfers','download'],['projects'],['transfers','upload','other']]) {
    const request=new Request('http://localhost/api/'+path.join('/'),{headers:{authorization:'Bearer synthetic-one-use'}});
    assert.equal((await proxy(request,{params:Promise.resolve({path})})).status,200);
    assert.equal(forwarded.get('authorization'),path.length===2?'Bearer synthetic-one-use':null);
  }
});
test('gallery upload sends files in numeric order and leaves earlier images in place',async()=>{
  const state=context({images:['/images/existing.webp']});
  const names=[];
  state.files=['10.png','2.png','1.png'].map(name=>file(name));
  state.optimizeArtwork=async f=>{names.push(f.name);return f;};
  await uploadHandler(state);
  assert.deepEqual(names,['1.png','2.png','10.png']);
  assert.equal(state.p.images[0],'/images/existing.webp');
});
test('save and next selects the refreshed eligible draft only after success',async()=>{
  const save=handler('save(advance=false)');
  for(const published of [true,false]){
    const p={slug:'current',images:[]},next={slug:'next',revision:1},fresh={...next,revision:2,published};
    const state={...context(p),advance:true,next,original:p.slug,saveLock:{current:false},setSaving:()=>{},setSaveState:()=>{},setSaved:()=>{},setOriginal:v=>state.original=v,
      resetProject:v=>state.p=v,fingerprint:JSON.stringify,kitCollectionError,paletteInputValid,t,
      fetch:async()=>({}),readResponse:async()=>p,recovery:{discard:()=>{}},load:async()=>[fresh],
      revealSlug:{current:''},window:{scrollTo:()=>{}}};
    await save(state);
    assert.equal(state.p,published?p:fresh);
    assert.equal(state.original,state.p.slug);
    assert.equal(state.busy,false);
  }
});
