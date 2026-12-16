import {test} from 'node:test';
import assert from 'node:assert/strict';
import {shortestLongitudeDelta,createGlobeFocus,sampleGlobeFocus} from '../../frontend/lib/globe-focus.mjs';
test('globe takes shortest route across dateline',()=>{assert.equal(shortestLongitudeDelta(170,-170),20);assert.equal(shortestLongitudeDelta(-170,170),-20);assert.equal(shortestLongitudeDelta(890,-170),20);});
test('globe focus starts at current orientation and finishes at target',()=>{const f=createGlobeFocus({angle:170,latitude:20},{angle:-170,latitude:45},100);assert.deepEqual(sampleGlobeFocus(f,100),{angle:170,latitude:20,done:false});assert.deepEqual(sampleGlobeFocus(f,100+f.duration),{angle:190,latitude:45,done:true});});
test('globe focus bounds duration, latitude and progress',()=>{const f=createGlobeFocus({angle:0,latitude:0},{angle:179,latitude:90},100);assert.ok(f.duration>=450&&f.duration<=1350);assert.equal(sampleGlobeFocus(f,0).latitude,0);assert.equal(sampleGlobeFocus(f,9999).latitude,65);});
test('globe focus can be retargeted continuously',()=>{const f=createGlobeFocus({angle:20,latitude:20},{angle:110,latitude:40},0);const middle=sampleGlobeFocus(f,f.duration/2);const next=createGlobeFocus(middle,{angle:-70,latitude:-10},500);assert.deepEqual(sampleGlobeFocus(next,500),{angle:middle.angle,latitude:middle.latitude,done:false});});
