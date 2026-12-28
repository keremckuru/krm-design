import test from 'node:test';
import assert from 'node:assert/strict';
import {projectContactUrl,inquiryReference} from '../../frontend/lib/project-inquiry.js';
import {projectInquiryCopy} from '../../frontend/lib/project-inquiry-copy.js';
import {locales} from '../../frontend/lib/locale-registry.js';

test('normal inquiries skip catalog reads and ambiguous project URLs are ignored',async()=>{
  for(const value of [null,undefined,'','../admin','https://test.invalid','A', ['kit','kit'], 'a'.repeat(101)]){
    assert.equal(projectContactUrl(value),'/contact');
    assert.equal(await inquiryReference(value,()=>assert.fail('unexpected catalog fetch')),null);
  }
});
test('pass only the public project slug, title and cover to the contact page',async()=>{
  const load=async()=>[
    {slug:'draft',published:false},{slug:'removed',published:true,deleted:true},
    {slug:'kit-1',published:true,title:'A & B',images:['first','second'],description:'details'}
  ];
  assert.equal(projectContactUrl('kit-1'),'/contact?project=kit-1');
  assert.deepEqual(await inquiryReference('kit-1',load),{slug:'kit-1',title:'A & B',image:'first'});
  for(const slug of ['draft','removed','missing']) assert.equal(await inquiryReference(slug,load),null);
});
test('all public languages have the prompt, reference and removal labels',()=>{
  for(const [locale] of locales)for(const key of ['Inspired by this project?','Design reference','Remove reference'])
    assert.ok(projectInquiryCopy(key,locale),locale+' '+key);
});
