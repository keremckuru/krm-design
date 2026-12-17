import test from 'node:test';
import assert from 'node:assert/strict';
import {publicReadTimeout} from '../../frontend/lib/public-read-budget.js';
test('only cloud public catalog and hero reads receive cold-start headroom',()=>{
 for(const route of ['catalog','homepage-hero']){
   assert.equal(publicReadTimeout(route,false,true),75000);
   assert.equal(publicReadTimeout(route,true,true),30000);
   assert.equal(publicReadTimeout(route,false,false),30000);
 }
 for(const route of ['auth/me','public-settings','projects','media/x.webp','transfers/download','catalog?admin=1'])assert.equal(publicReadTimeout(route,false,true),30000);
});
