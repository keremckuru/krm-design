import {test} from 'node:test';
import assert from 'node:assert/strict';
import {expandedLocaleCodes} from '../../frontend/lib/expanded-locales.js';
import {explicitCopyFor,translate} from '../../frontend/lib/translations.js';
import {finalLocalePolish} from '../../frontend/lib/final-locale-polish.js';
test('expanded interface covers final gallery, editorial, globe and accessibility copy',()=>{
 const keys=Object.keys(finalLocalePolish.ar);
 assert.equal(keys.length,23);
 for(const locale of expandedLocaleCodes){
  for(const key of keys){assert.ok(explicitCopyFor(key,locale),locale+' '+key);}
 }
 for(const [locale,dictionary] of Object.entries(finalLocalePolish)){
  assert.deepEqual(Object.keys(dictionary),keys);
  for(const [key,value] of Object.entries(dictionary)){
   assert.ok(value.trim());assert.notEqual(value,key);
  }
 }
});
test('final polish preserves regional locale and user-authored text',()=>{
 assert.equal(translate('Kit collection','pt-BR'),'Coleção de uniformes');
 assert.equal(translate('Kit collection','es-419'),'Colección de uniformes');
 assert.equal(translate('An original design by KRM','ar'),'An original design by KRM');
 assert.equal(translate('Pan left','ar'),'حرّك لليسار');
});
