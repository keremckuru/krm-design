import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderPresentation} from '../../frontend/lib/render-presentation.js';
test('neutral render surfaces never depend on any project colour',()=>{
 const palettes=[{}, {primary:'#263d63',secondary:'#e8d6a2'}, {primary:'#EEECE5',secondary:'#477AA9'}, {primary:'#870C2D',secondary:'#E99A21',additional:['#FF0000']}];
 for(const theme of ['light','dark']){
  const neutral=renderPresentation({},theme);
  for(const palette of palettes){
   const r=renderPresentation(palette,theme);
   for(const key of ['mat','edge','ink','edgeInk'])assert.equal(r[key],neutral[key]);
   for(const key of ['mat','edge'])assert.match(r[key],/^#([A-F0-9]{2})\1\1$/i);
  }
 }
 assert.notEqual(renderPresentation({},'light').mat,renderPresentation({},'dark').mat);
 assert.equal(renderPresentation({},'light').ink,'#000000');
 assert.equal(renderPresentation({},'dark').ink,'#ffffff');
 assert.equal(renderPresentation({primary:'bad'}).primary,'#252923');
 assert.equal(renderPresentation(palettes[1]).primary,'#263D63');
});
