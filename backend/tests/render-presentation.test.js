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

test('studio backdrop stays clean and luminous even in dark mode',()=>{
 const pale={primary:'#EEECE5',secondary:'#477AA9'},deep={primary:'#870C2D',secondary:'#E99A21'};
 for(const theme of ['light','dark']){
  const white=renderPresentation(pale,theme),red=renderPresentation(deep,theme);
  assert.notEqual(white.mat,red.mat);
  const channels=hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16));
  assert.ok(Math.min(...channels(white.mat))>125);assert.ok(Math.min(...channels(red.mat))>175);
  assert.equal(white.ink,'#000000');assert.equal(red.ink,'#000000');
  assert.notEqual(white.mat,renderPresentation({...pale,secondary:'#AA7744'},theme).mat);
 }
});
