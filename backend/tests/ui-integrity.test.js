import test from 'node:test';
import assert from 'node:assert/strict';
import {uppercaseBrandLabel,brandKey} from '../../frontend/lib/brand-identity.js';
test('brand presentation uses stable uppercase without changing canonical filters',()=>{
 for(const [label,expected] of [['adidas','ADIDAS'],['Nike','NIKE'],['Dries Van Noten','DRIES VAN NOTEN'],['İstanbul Studio','İSTANBUL STUDIO']]){assert.equal(uppercaseBrandLabel(label),expected);assert.equal(brandKey(label),label.toLocaleLowerCase('en-US'));}
});
