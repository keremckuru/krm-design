import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inquirySchema} from '../src/routes/inquiries.js';
import {inquiryServices,inquiryBudgets,inquiryServiceLabel} from '../../frontend/lib/studio-content.js';
const base={name:'Local synthetic visitor',email:'synthetic@example.invalid',company:'Fixture',deadline:'2027-01-10',message:'Synthetic inquiry compatibility verification only.',website:''};
test('all new stable service and budget identifiers pass existing backend validation',()=>{
    for(const service of inquiryServices)assert.equal(inquiryServiceLabel(service.id),service.label);
    for(const service of inquiryServices)for(const budget of inquiryBudgets){const result=inquirySchema.parse({...base,service:service.id,budget});assert.equal(result.service,service.id);assert.equal(result.budget,budget);}
});
test('legacy services and budgets remain accepted without rewriting historical identifiers',()=>{
    assert.equal(inquiryServiceLabel('Art direction / campaign'),'Art direction / campaign');
    for(const service of ['Kit design','Merchandise design','Art direction / campaign','Visual identity','Something else'])for(const budget of ['Under €500','€500–€1,500','€1,500–€5,000','€5,000+']){
        const result=inquirySchema.parse({...base,service,budget});assert.equal(result.service,service);assert.equal(result.budget,budget);
    }
});
test('new options do not weaken bounds, honeypot or required inquiry validation',()=>{
    const good={...base,service:inquiryServices[0].id,budget:inquiryBudgets[0]};
    for(const bad of [{service:''},{budget:''},{service:'a'.repeat(81)},{budget:'a'.repeat(81)},{website:'spam'},{message:'short'},{email:'invalid'}])assert.equal(inquirySchema.safeParse({...good,...bad}).success,false);
});
