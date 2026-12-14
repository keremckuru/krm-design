import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectMetadata,recordedModified} from '../../frontend/lib/project-seo.js';
import {createGalleryLoader,createGalleryNavigation} from '../../frontend/lib/gallery-navigation.js';
import {translate} from '../../frontend/lib/translations.js';
test('private or missing projects never expose project-specific social metadata',()=>{
 for(const p of [null,{published:false,title:'Private title',images:['/api/media/aaaa.webp']},{published:true,deleted:true,title:'Trashed title'}]){
  const meta=projectMetadata(p);assert.equal(meta.robots.index,false);assert.ok(!JSON.stringify(meta).includes('Private title'));assert.equal(meta.openGraph,undefined);
 }
});
test('published social previews use authentic media, localized description and explicit Twitter fields',()=>{
 const p={published:true,slug:'published',title:'Owner title',description:'Creative Practice',images:['/api/media/aaaa.webp']};
 const meta=projectMetadata(p,'tr');assert.equal(meta.description,translate(p.description,'tr'));assert.equal(meta.twitter.description,meta.description);assert.equal(meta.twitter.images[0],p.images[0]);assert.equal(meta.openGraph.images[0].alt,p.title);assert.equal(meta.alternates.canonical,'/projects/published');
 assert.equal(projectMetadata({...p,images:[]}).openGraph.images[0].url,'/krmIconDarkMode.png');
 assert.equal(projectMetadata({...p,images:['https://unverified.invalid/image.webp']}).twitter.images[0],'/krmIconDarkMode.png');
});
test('sitemap modification dates reflect recorded saves, never request time or invented dates',()=>{
 assert.equal(recordedModified({updated:'2026-12-01T10:20:30Z'}),'2026-12-01T10:20:30.000Z');
 assert.equal(recordedModified({}),undefined);assert.equal(recordedModified({updated:'invalid'}),undefined);
});
test('gallery navigation normalizes a retained index after the public image collection shrinks',async()=>{
 let prepared=false;
 const controller=createGalleryNavigation({count:1,initial:5,prepare:async()=>{prepared=true;},commit:()=>assert.fail('single image already displayed'),pending:()=>{},error:()=>{}});
 await controller.move(1);assert.equal(prepared,false);
});
test('gallery preload recovers once through the authorized proxy and reuses the recovered native node',async()=>{
 const images=[];const load=createGalleryLoader(()=>{const image={decode:async()=>{}};images.push(image);return image;},8,{recoveryUrl:src=>src.startsWith('https://worker.example/')?'/api/media/aaaa.webp':'',retryDelay:()=>0});
 const source={src:'https://worker.example/api/media/aaaa.webp',srcSet:'worker-responsive',sizes:'90vw'};
 const pending=load(source),image=images[0];image.onerror();await new Promise(r=>setTimeout(r,10));assert.equal(image.src,'/api/media/aaaa.webp');assert.equal(image.srcset,'');image.onload();await pending;assert.equal(load.peek(source),image);assert.equal(await load(source),image);assert.equal(images.length,1);
});
test('gallery recovery failure terminates; unrelated source errors do not become proxy requests',async()=>{
 let image;const load=createGalleryLoader(()=>image={decode:async()=>{}},8,{recoveryUrl:src=>src.startsWith('https://worker.example/')?'/api/media/aaaa.webp':'',retryDelay:()=>0});
 const pending=load({src:'https://worker.example/api/media/aaaa.webp',srcSet:'',sizes:'90vw'});image.onerror();await new Promise(r=>setTimeout(r,10));image.onerror();await assert.rejects(pending);
 const unrelated=load({src:'/images/static.webp',srcSet:'',sizes:'90vw'});image.onerror();await assert.rejects(unrelated);
});
