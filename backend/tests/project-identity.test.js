import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectIdentity,editorialGroups} from '../../frontend/lib/project-identity.js';
import {descriptionParagraphs} from '../../frontend/lib/editorial-description.js';
import {locales,translationFor,translate} from '../../frontend/lib/translations.js';
test('only stored valid palette values are exposed; secondary controls use accessible ink',()=>{
 for(const value of [undefined,null,{}, {primary:'red',secondary:'#fff'}, {primary:'not hex'}])assert.deepEqual(projectIdentity(value).colors,[]);
 for(const hex of ['#ffffff','#000000','#777777','#FAFCFE','#101010','#ff0000']){
  const p=projectIdentity({secondary:hex});assert.equal(p.accent,hex.toUpperCase());
  const [r,g,b]=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  const luminance=.2126*r+.7152*g+.0722*b;
  const ratio=p.ink==='#000000'?(luminance+.05)/.05:1.05/(luminance+.05);assert.ok(ratio>=4.5);
 }
 const input={primary:'#abcdef',secondary:'#000000'};projectIdentity(input);assert.equal(input.primary,'#abcdef');
});
test('content grouping retains all categories, order, objects and images',()=>{
 const blocks=['Inspiration','Inspiration','Custom','Inspiration','Design Details'].map(category=>({category,images:[{src:'same.webp'}]}));
 const groups=editorialGroups(blocks);assert.deepEqual(groups.map(g=>g.entries.length),[2,1,1,1]);
 assert.deepEqual(groups.flatMap(g=>g.entries.map(e=>e.block)),blocks);assert.equal(groups[0].entries[0].block,blocks[0]);
});
test('semantic paragraphs preserve every authored character and do not split sentences or single newlines',()=>{
 for(const text of ['', 'short.', '  lowercase\nline.  ', 'a\n\nb\n\n\nc', 'a\r\n \r\n  b\r\n', '\n\nbody\n\n', '  tekst 日本語\n\n한국어  '])assert.equal(descriptionParagraphs(text).join(''),text);
 assert.equal(descriptionParagraphs('one. two.\nline').length,1);assert.equal(descriptionParagraphs('one\n\ntwo').length,2);
 for(const [locale] of locales)assert.equal(translate('  unpublished lowercase text.\n\n body  ',locale),'  unpublished lowercase text.\n\n body  ');
});
test('new public copy exists in every locale',()=>{
 for(const [locale] of locales)for(const key of ['Inspiration','Explore inspiration','Close inspiration','Project palette','Primary color','Secondary color','Copy HEX','HEX copied.','Copy unavailable. Select the HEX value.'])assert.ok(translationFor(key,locale),`${locale}: ${key}`);
});
