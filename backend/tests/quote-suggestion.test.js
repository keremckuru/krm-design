import test from 'node:test';
import assert from 'node:assert/strict';
import {inquirySchema} from '../src/routes/inquiries.js';
import {suggestQuote} from '../src/quote-suggestion.js';
import {briefPayload,initialBrief,kitServices,visualService,imageCounts} from '../../frontend/lib/quote-brief.js';

const draft={...initialBrief(),name:'Test Studio',email:'local@example.org',message:'An isolated browser test for a football design.'};
const payload=extra=>briefPayload({...draft,...extra},null,'');
// Synthetic cents for arithmetic tests, unrelated to studio prices.
const rates=JSON.stringify({kits:Object.fromEntries(kitServices.map((k,i)=>[k,501+i])),
    images:Object.fromEntries(imageCounts.map(n=>[n,n*17])),priorityPercent:15});
test('all design combinations map to the correct service and a private suggestion',()=>{
  for (const [i,service] of kitServices.entries()){
    const row=inquirySchema.parse(payload({production:!!(i&1),campaign:!!(i&2),designs:3,timing:'priority'}));
    assert.equal(row.service,service);
    const base=3*(501+i),extras=Math.round(base*.15);
    assert.deepEqual(suggestQuote(row,rates),{currency:'EUR',quantity:3,unit:501+i,extras,total:base+extras});
  }
});
test('an existing design uses exactly one image bundle, regardless of earlier kit selections',()=>{
  for(const images of imageCounts){
    const row=inquirySchema.parse(payload({visual:true,images,designs:6,production:true,campaign:true}));
    assert.equal(row.service,visualService);
    assert.equal(suggestQuote(row,rates).total,images*17);
  }
});
test('invalid instructions and price injection cannot alter a quote',()=>{
  const good=payload({});
  for(const brief of [{count:0},{count:101},{count:1.5},{client:'fake'},{timing:'free'},{unit:1}]){
    assert.equal(inquirySchema.safeParse({...good,brief:{...good.brief,...brief}}).success,false);
  }
  for(const change of [{service:'Custom'}, {budget:'unknown'}, {deadline:'not a date'}, {website:'spam'}, {message:'short'}]){
    assert.equal(inquirySchema.safeParse({...good,...change}).success,false);
  }
  assert.equal(inquirySchema.safeParse(payload({visual:true,images:4})).success,false);
  assert.deepEqual(inquirySchema.parse({...good,suggestion:{total:1},studio:{paid:12}}),good);
  for (const config of ['','{}','invalid','null']) assert.equal(suggestQuote(good,config),null);
});
