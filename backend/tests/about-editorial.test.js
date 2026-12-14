import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aboutMaster,aboutWork,aboutSocials,aboutProfile,aboutProjectSlugs,aboutProjectImages} from '../../frontend/lib/about-content.js';
import {aboutCopy} from '../../frontend/lib/about-translations.js';
import {locales,translate,translationFor} from '../../frontend/lib/translations.js';
test('approved About facts and all 15 locale entries are complete',()=>{
 assert.equal(aboutWork[1].name,'Üsküp 1911 FK');
 assert.ok(aboutMaster.introduction.includes('software engineering student'));
 assert.ok(aboutMaster.adana.includes('two seasons'));
 assert.ok(!JSON.stringify(aboutMaster).match(/29,?000|FK Skopje|Infinity|agency/i));
 for(const source of Object.values(aboutMaster)){
  assert.equal(aboutCopy[source].length,14);
  for(const [locale] of locales)assert.ok(translationFor(source,locale),`${locale}: ${source}`);
  assert.equal(translate(source,'en'),source);
 }
});
test('unverified and invalid social settings are not visitor-facing placeholders',()=>{
 assert.deepEqual(aboutSocials().map(l=>l.label),['Instagram','Contact']);
 for(const value of ['',undefined,'https://linkedin.com','https://linkedin.com/company/club','http://linkedin.com/in/owner','https://owner@linkedin.com/in/owner','https://linkedin.com/in/owner?q=1','javascript:alert(1)','https://linkedin.com.evil.test/in/owner'])assert.equal(aboutProfile(value,'linkedin'),null);
 for(const value of ['https://github.com','https://github.com/login','https://github.com/owner/repo','https://github.com/owner#x'])assert.equal(aboutProfile(value,'github'),null);
 const configured=aboutSocials({ABOUT_LINKEDIN_URL:'https://www.linkedin.com/in/verified-owner/',ABOUT_GITHUB_URL:'https://github.com/verified-owner'});
 assert.equal(configured.length,4);assert.equal(configured[0].href,'https://instagram.com/krmdesign');assert.equal(configured.at(-1).href,'/contact');
});
test('optional About imagery requires exact configured published project and safe media',()=>{
 assert.deepEqual(aboutProjectSlugs({}),{adana:'',uskup:'',esports:''});
 const rows=[{slug:'actual-produced-work',published:true,images:['/api/media/aaaa.webp'],title:'Verified work'},{slug:'private-work',published:false,images:['/api/media/bbbb.webp']},{slug:'deleted',published:true,deleted:true,images:['/api/media/cccc.webp']},{slug:'foreign',published:true,images:['https://example.invalid/unverified.jpg']}];
 assert.deepEqual(aboutProjectImages(rows,{adana:'private-work',uskup:'deleted',esports:'foreign'}),{});
 const image=aboutProjectImages(rows,{adana:'actual-produced-work'}).adana;assert.equal(image.src,'/api/media/aaaa.webp');assert.equal(image.slug,'actual-produced-work');
 assert.deepEqual(aboutProjectImages(rows,{adana:'guessed-link'}),{});
});
