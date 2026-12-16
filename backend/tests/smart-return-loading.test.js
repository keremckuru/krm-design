import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveProjectReturn,canReturnThroughHistory} from '../../frontend/lib/smart-return.js';
import {mediaPlaceholderStyle} from '../../frontend/lib/media-placeholder.js';
const origin='https://krmdesign.vercel.app',current=origin+'/projects/kit',now=10000;
const resolve=(referrer,saved)=>resolveProjectReturn({origin,current,referrer,saved,now});
test('smart return trusts actual same-origin source and retains archive query',()=>{
 assert.deepEqual(resolve(origin+'/projects?team=Ajax&page=2&view=explore'),{href:'/projects?team=Ajax&page=2&view=explore',kind:'archive',direct:true});
 assert.equal(resolve(origin+'/').kind,'home');assert.equal(resolve(origin+'/world').kind,'world');
});
test('direct and foreign visits ignore stale memory and reject invalid paths',()=>{
 for(const referrer of ['', 'https://evil.invalid/projects?team=Ajax',origin+'/admin',origin+'/projects/kit/extra'])assert.deepEqual(resolve(referrer,{href:'/world',target:'/projects/kit',at:now}),{href:'/projects',kind:'archive',direct:false});
});
test('only matching recent project navigation inherits an allowed source',()=>{
 const ref=origin+'/projects/other',saved={target:'/projects/other',href:'/projects?team=Ajax',at:now-1};
 assert.equal(resolve(ref,saved).href,saved.href);assert.equal(resolve(ref,{...saved,target:'/projects/different'}).href,'/projects');
 assert.equal(resolve(ref,{...saved,href:'//evil.invalid'}).href,'/projects');assert.equal(resolve(ref,{...saved,at:now-7200001}).href,'/projects');
});
test('history back is used only for exact immediate same-origin source',()=>{
 const args={href:'/projects?page=2',origin,referrer:origin+'/projects?page=2',previousEntry:origin+'/projects?page=2',direct:true};
 assert.equal(canReturnThroughHistory(args),true);assert.equal(canReturnThroughHistory({...args,previousEntry:origin+'/projects?page=1'}),false);assert.equal(canReturnThroughHistory({...args,direct:false}),false);
});
test('fallback shape retains explicit dimensions, compact frames and fill geometry',()=>{
 assert.equal(mediaPlaceholderStyle({width:400,height:500}).aspectRatio,'400 / 500');
 assert.equal(mediaPlaceholderStyle({width:400,height:500,style:{width:'100%',height:'100%',aspectRatio:'4 / 5'}}).height,'100%');
 assert.equal(mediaPlaceholderStyle({fill:true}).position,'absolute');assert.equal(mediaPlaceholderStyle({width:-1,height:0}).aspectRatio,undefined);
});
