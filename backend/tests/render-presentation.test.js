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
