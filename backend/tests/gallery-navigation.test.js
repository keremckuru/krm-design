import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adjacentIndices,createGalleryLoader,createGalleryNavigation,distinctGalleryIndices,galleryIndex,swipeAxis,swipeDirection} from '../../frontend/lib/gallery-navigation.js';
import {locales,translationFor} from '../../frontend/lib/translations.js';

const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
function navigation(count=5){
 const requests=new Map(),commits=[],errors=[],pending=[];
 const controller=createGalleryNavigation({count,prepare:i=>{const job=deferred();requests.set(i,job);return job.promise;},commit:i=>commits.push(i),error:e=>errors.push(e),pending:v=>pending.push(v)});
 return {controller,requests,commits,errors,pending};
}
test('rapid next requests accumulate, and late decodes cannot replace the latest selection',async()=>{
 const n=navigation(),first=n.controller.move(1),second=n.controller.move(1);
 n.requests.get(2).resolve();await second;
 n.requests.get(1).resolve();await first;
 assert.deepEqual(n.commits,[2]);assert.equal(n.pending.at(-1),false);
});
test('reversing back to displayed image cancels the outstanding navigation',async()=>{
 const n=navigation(),first=n.controller.move(1);await n.controller.move(-1);
 n.requests.get(1).resolve();await first;
 assert.deepEqual(n.commits,[]);assert.equal(n.pending.at(-1),false);
});
test('failed images retain the displayed frame and can be retried',async()=>{
 const n=navigation(),first=n.controller.move(1);n.requests.get(1).reject();await first;
 assert.deepEqual(n.commits,[]);assert.equal(n.errors.at(-1),'Image unavailable');
 const retry=n.controller.retry();n.requests.get(1).resolve();await retry;
 assert.deepEqual(n.commits,[1]);assert.equal(n.errors.at(-1),'');
});
test('unmount ignores pending commits and errors',async()=>{
 const n=navigation(),first=n.controller.move(1);n.controller.dispose();n.requests.get(1).reject();await first;
 assert.deepEqual(n.commits,[]);assert.ok(!n.errors.includes('Image unavailable'));
});
test('circular boundaries and single-image navigation preserve existing semantics',async()=>{
 assert.equal(galleryIndex(-1,5),4);assert.equal(galleryIndex(5,5),0);assert.equal(galleryIndex(1,0),0);
 const n=navigation(1);await n.controller.move(1);await n.controller.move(-1);
 assert.equal(n.requests.size,0);assert.deepEqual(n.commits,[]);
});
test('spatial keeps the selected image and avoids simultaneous repeated asset nodes',()=>{
 assert.deepEqual(distinctGalleryIndices([2,1,3],['a','a','b','a']),[2,1]);
 assert.deepEqual(distinctGalleryIndices([0,1,2],['a','a','a']),[0]);
 assert.deepEqual(distinctGalleryIndices([0,0,0],['a']),[0]);
});
test('preloading is bounded to unique neighbours and disabled on constrained networks',()=>{
 assert.deepEqual(adjacentIndices(0,5),[4,1]);assert.deepEqual(adjacentIndices(0,2),[1]);assert.deepEqual(adjacentIndices(0,1),[]);
 for(const connection of [{saveData:true},{effectiveType:'2g'},{effectiveType:'slow-2g'}])assert.deepEqual(adjacentIndices(0,100,connection),[]);
 assert.equal(adjacentIndices(2,100,{effectiveType:'4g'}).length,2);
});
test('gesture intent and thresholds reject vertical scrolling, jitter and short drags',()=>{
 assert.equal(swipeAxis(5,2),null);assert.equal(swipeAxis(20,40),'y');assert.equal(swipeAxis(30,28),'y');assert.equal(swipeAxis(-40,10),'x');
 assert.equal(swipeDirection(-90,400,390),1);assert.equal(swipeDirection(90,400,390),-1);
 assert.equal(swipeDirection(20,10,320),0);assert.equal(swipeDirection(-30,40,390),1);assert.equal(swipeDirection(30,400,390),0);
});
test('matching responsive sources coalesce preload and navigation until decoded',async()=>{
 const images=[],load=createGalleryLoader(()=>{const img={decode:()=>Promise.resolve()};images.push(img);return img;});
 const source={src:'/a.webp',srcSet:'/a-600.webp 600w, /a.webp 1200w',sizes:'90vw'};
 const a=load(source,'low');assert.equal(images[0].fetchPriority,'low');
 const b=load({...source},'high');assert.equal(a,b);assert.equal(images.length,1);assert.equal(images[0].fetchPriority,'high');
 assert.equal(images[0].srcset,source.srcSet);assert.equal(images[0].sizes,source.sizes);
 images[0].onload();await a;assert.equal(load(source),a);
});
test('loader failure permits retry and evicts old decoded references',async()=>{
 const images=[],load=createGalleryLoader(()=>{const img={decode:()=>Promise.resolve()};images.push(img);return img;},2);
 const source=n=>({src:`/${n}.webp`,srcSet:'',sizes:'90vw'});
 const first=load(source(1));images[0].onerror();await assert.rejects(first);
 const retry=load(source(1));assert.equal(images.length,2);images[1].onload();await retry;
 for(const i of [2,3]){const job=load(source(i));images.at(-1).onload();await job;}
 const evicted=load(source(1));assert.equal(images.length,5);images.at(-1).onload();await evicted;
});
test('decoded DOM nodes can be reused without a second no-store image request',async()=>{
 let created=0;
 const load=createGalleryLoader(()=>{created++;throw new Error('must reuse existing image');});
 const source={src:'/already-visible.webp',srcSet:'',sizes:'90vw'},image={naturalWidth:600};
 load.remember(source,image);
 assert.equal(load.peek(source),image);assert.equal(await load(source),image);assert.equal(created,0);
 load.clear();assert.equal(load.peek(source),undefined);
});
test('all gallery labels resolve across all 25 supported locales',()=>{
 assert.equal(locales.length,25);
 for(const [locale] of locales)for(const key of ['Image gallery','Spatial','Previous image','Next image','Inspect image','Swipe to view','Image unavailable','Try again','Loading image…'])assert.ok(translationFor(key,locale),`${locale}: ${key}`);
});
