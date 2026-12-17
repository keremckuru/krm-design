import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderPresentation} from '../../frontend/lib/render-presentation.js';
test('render theme is driven only by primary and secondary; invalid colors fail safely',()=>{
 const p={primary:'#263d63',secondary:'#e8d6a2'};
 for(const theme of ['light','dark']){
  const r=renderPresentation(p,theme);assert.deepEqual(r,renderPresentation({...p,additional:['#FF0000']},theme));
  for(const value of Object.values(r))assert.match(value,/^#[A-F0-9]{6}$/i);
 }
 assert.notEqual(renderPresentation(p,'light').mat,renderPresentation(p,'dark').mat);
 assert.equal(renderPresentation({primary:'bad'}).primary,'#252923');
});

test('light and dark studio directions stay distinct and use both project colours',()=>{
 const pale={primary:'#EEECE5',secondary:'#477AA9'},deep={primary:'#870C2D',secondary:'#E99A21'};
 const channels=hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16));
 for(const palette of [pale,deep]){
  const light=renderPresentation(palette,'light'),dark=renderPresentation(palette,'dark');
  assert.ok(Math.min(...channels(light.mat))>180);assert.ok(Math.max(...channels(dark.mat))<110);
  assert.equal(light.ink,'#000000');assert.equal(dark.ink,'#ffffff');
  for(const theme of ['light','dark']){
   const r=renderPresentation(palette,theme);
   assert.notEqual(r.stagePrimary,r.stageSecondary);
   assert.notEqual(r.stagePrimary,renderPresentation({...palette,primary:palette===pale?'#F8E9A1':'#10203D'},theme).stagePrimary);
   assert.notEqual(r.stageSecondary,renderPresentation({...palette,secondary:'#AACCEE'},theme).stageSecondary);
  }
 }
});
