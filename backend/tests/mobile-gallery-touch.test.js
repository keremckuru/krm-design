import test from 'node:test';
import assert from 'node:assert/strict';
import {beginCompactSwipe,trackCompactSwipe,finishCompactSwipe,thumbScrollDelta} from '../../frontend/lib/mobile-gallery-touch.js';
const point=(x,y,id=1)=>({clientX:x,clientY:y,identifier:id});
const start=()=>beginCompactSwipe(point(80,80),0);
test('compact taps and jitter still open project links',()=>{
 assert.deepEqual(finishCompactSwipe(start(),point(84,85),120,150),{direction:0,suppress:false});
});
test('vertical and diagonal scroll never advances the compact gallery',()=>{
 const vertical=trackCompactSwipe(start(),point(82,110));
 assert.deepEqual(finishCompactSwipe(vertical,point(10,180),180,150),{direction:0,suppress:true});
 assert.equal(finishCompactSwipe(start(),point(25,135),180,150).direction,0);
});
test('horizontal swipes move both directions and short drags suppress activation',()=>{
 assert.deepEqual(finishCompactSwipe(start(),point(20,82),150,150),{direction:1,suppress:true});
 assert.equal(finishCompactSwipe(start(),point(140,81),150,150).direction,-1);
 assert.deepEqual(finishCompactSwipe(start(),point(65,80),200,150),{direction:0,suppress:true});
});
test('mismatched or cancelled touches never navigate',()=>{
 assert.equal(trackCompactSwipe(start(),point(0,80,2)),null);
 assert.equal(finishCompactSwipe(null,point(0,80),150,150).direction,0);
});
test('darkroom contact sheet changes horizontal scroll only when selection is clipped',()=>{
 assert.equal(thumbScrollDelta({left:10,right:210},{left:30,right:80}),0);
 assert.equal(thumbScrollDelta({left:10,right:210},{left:-15,right:35}),-25);
 assert.equal(thumbScrollDelta({left:10,right:210},{left:185,right:235}),25);
});
