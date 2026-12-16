import {test} from 'node:test';
import assert from 'node:assert/strict';
import {locales,textDirection,isLocale} from '../../frontend/lib/locale-registry.js';
import {expandedLocaleCodes,expandedCopy,expandedSeasonal,regionalBase} from '../../frontend/lib/expanded-locales.js';
import {explicitCopyFor,translate} from '../../frontend/lib/translations.js';
import {aboutMaster} from '../../frontend/lib/about-content.js';
import {services,additions,standalone,workingTerms} from '../../frontend/lib/studio-content.js';
import {seasonalTickerMessage} from '../../frontend/lib/seasonal-copy.js';
import {languageCodes} from '../../frontend/lib/translation-coverage.js';
test('25 distinct locales, regional Spanish and Portuguese, validated RTL and admin coverage',()=>{
 assert.equal(locales.length,25);
 assert.equal(new Set(locales.map(([id])=>id)).size,25);
 assert.deepEqual(languageCodes,locales.map(([id])=>id));
 for(const code of expandedLocaleCodes){assert(isLocale(code));assert.doesNotThrow(()=>new Intl.NumberFormat(code));assert.equal(textDirection(code),code==='ar'?'rtl':'ltr');}
 assert.equal(isLocale('la'),false);assert.equal(textDirection('invalid'),'ltr');
});
test('new language dictionaries preserve placeholders and translate approved public interface and About text',()=>{
 const core=['Home','Portfolio','The Archive','Contact','Language','Dark mode','Search projects','All countries','No projects match these filters.','Image gallery','Previous image','Next image','Random Project','Render view','Home kit','Independent concept. Not an official collaboration or endorsement by the featured clubs or brands.',...Object.values(aboutMaster),...services.flatMap(s=>[s.name,s.intro,...s.items,s.note].filter(Boolean)),...additions,standalone,...workingTerms.flat()];
 for(const code of expandedLocaleCodes){
  for(const key of core)assert.ok(explicitCopyFor(key,code),code+' '+key);
  for(const [key,value] of Object.entries(expandedCopy[code]))assert.deepEqual([...value.matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort(),[...key.matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort(),code+' '+key);
  assert.equal(translate('Design by KRM — Unmapped authored title',code),'Design by KRM — Unmapped authored title');
 }
 assert.equal(translate('Kit collection','pt-BR'),'Coleção de uniformes');
 assert.equal(translate('Kit collection','es-419'),'Colección de uniformes');
});
test('new seasonal messages are available for all 21 editions; overrides remain exact and regional fallback stays localized',()=>{
 for(const [code,entries] of Object.entries(expandedSeasonal)){assert.equal(Object.keys(entries).length,21);for(const [id,value] of Object.entries(entries))assert.equal(seasonalTickerMessage(id,code),value.toLocaleUpperCase(code));}
 for(const [code,parent] of Object.entries(regionalBase))assert.equal(seasonalTickerMessage('christmas',code),seasonalTickerMessage('christmas',parent));
 assert.equal(seasonalTickerMessage('christmas','ar',{christmas:{ar:'اختبار'}}),'اختبار');
});
