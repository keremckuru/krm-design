import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {publicMediaRecoveryUrl} from '../../frontend/lib/media.js';

test('public fallback allowlist and bounded hook lifecycle',async()=>{
 const old={...process.env};
 process.env.NEXT_PUBLIC_MEDIA_DELIVERY='worker';
 process.env.NEXT_PUBLIC_MEDIA_WORKER_ORIGIN='https://media.fixture.invalid';
 try{
  const good='https://media.fixture.invalid/api/media/abcdef-600.webp';
  assert.equal(publicMediaRecoveryUrl(good),'/api/media/abcdef-600.webp');
  for(const url of ['/api/media/abcdef.webp',good+'?x=1',good+'#x',good.replace('media.fixture','other.fixture'),good.replace('.webp','.original')])assert.equal(publicMediaRecoveryUrl(url),'');
  const source=(await readFile(new URL('../../frontend/components/use-media-recovery.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace('export function','function');
  let refs=[],states=[],effects=[],ri=0,si=0,pending=new Map(),id=0,delay;
  const context={publicMediaRecoveryUrl,useRef:v=>refs[ri++]??(refs[ri-1]={current:v}),useState:v=>{const i=si++;if(!(i in states))states[i]=v;return [states[i],v=>states[i]=v];},useEffect:fn=>effects.push(fn),setTimeout:(fn,ms)=>{delay=ms;pending.set(++id,fn);return id;},clearTimeout:id=>pending.delete(id),Math};
  vm.createContext(context);vm.runInContext(source+';globalThis.hook=useMediaRecovery;',context);
  const render=()=>{ri=si=0;return context.hook();};
  let hook=render();const node={currentSrc:good,complete:true,naturalWidth:0};hook.image.current=node;
  const cleanup=effects.shift()();assert.equal(pending.size,1);assert.ok(delay>=600&&delay<1200);
  hook.onError({currentTarget:node});assert.equal(pending.size,1);
  cleanup();assert.equal(pending.size,0);
  // Strict Mode setup/cleanup/setup must still schedule recovery.
  render();const cleanup2=effects.pop()();assert.equal(pending.size,1);
  const fn=[...pending.values()][0];pending.clear();fn();hook=render();assert.equal(hook.fallback,'/api/media/abcdef-600.webp');
  hook.onError({currentTarget:{currentSrc:hook.fallback}});hook=render();assert.equal(hook.failed,true);assert.equal(pending.size,0);cleanup2();
 }finally{for(const key of ['NEXT_PUBLIC_MEDIA_DELIVERY','NEXT_PUBLIC_MEDIA_WORKER_ORIGIN']){if(old[key]===undefined)delete process.env[key];else process.env[key]=old[key];}}
});
