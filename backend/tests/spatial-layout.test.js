import test from 'node:test';
import assert from 'node:assert/strict';
import {spatialCards,spatialIndex,SPATIAL_AUTOPLAY_MS,PROJECT_SPATIAL_AUTOPLAY_MS,SPATIAL_SPRING} from '../../frontend/lib/spatial-layout.js';

test('spatial stage wraps in both directions and has one centered card',()=>{
 assert.equal(spatialIndex(-1,5),4);assert.equal(spatialIndex(5,5),0);assert.equal(spatialIndex(0,0),0);
 const cards=spatialCards(0,6);assert.deepEqual(cards.map(c=>c.index),[0,5,1,4,2]);assert.equal(cards.filter(c=>c.center).length,1);assert.equal(cards[0].pose.x,'0%');assert.equal(cards[0].pose.zIndex,10);
});
test('small galleries and duplicate images never mount duplicate cards',()=>{
 assert.deepEqual(spatialCards(0,0),[]);assert.equal(spatialCards(0,1).length,1);assert.equal(spatialCards(0,2).length,2);
 const ids=['a','a','b','b','c'];const cards=spatialCards(0,ids.length,{keyForIndex:i=>ids[i]});assert.deepEqual(new Set(cards.map(c=>c.key)),new Set(ids));assert.equal(cards.length,3);
});
test('mobile spatial uses two side previews with matching direction and scale',()=>{
 const cards=spatialCards(2,5,{mobile:true});assert.deepEqual(cards.map(c=>c.offset),[0,-1,1]);assert.equal(cards[1].pose.x,'-29%');assert.equal(cards[2].pose.rotate,6);assert.equal(cards[1].pose.scale,.87);assert.equal(cards[1].pose.opacity,.35);
});
test('desktop depth and animation timings are shared',()=>{
 const cards=spatialCards(0,5);assert.equal(cards[1].pose.scale,.9);assert.equal(cards[3].pose.x,'-120%');assert.equal(cards[3].pose.filter,'brightness(0.3)');assert.equal(SPATIAL_AUTOPLAY_MS,3500);assert.equal(PROJECT_SPATIAL_AUTOPLAY_MS,2000);assert.equal(SPATIAL_SPRING.damping,30);
});
