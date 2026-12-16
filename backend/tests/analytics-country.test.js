import {test} from 'node:test';
import assert from 'node:assert/strict';
import {trustedCountry,incrementPrimary,incrementCountry,mergeAnalyticsCounts,countryCounts,isGeoKey} from '../src/analytics-country.js';
import {recordedComparison} from '../src/analytics-comparison.js';
import {analyticsGeoHeaders} from '../../frontend/lib/analytics-geo-proxy.js';
const secret='ab'.repeat(32),other='cd'.repeat(32);
const base='/|desktop|direct';
const headers=(code,proof=secret)=>new Headers({'x-krm-analytics-country':code,'x-krm-analytics-key':proof});
test('country is accepted only from configured authenticated server metadata and valid country codes',()=>{
 assert.equal(trustedCountry(headers('TR'),secret),'TR');
 for(const bad of ['ZZ','XX','GB-LND','tr','US,TR'])assert.equal(trustedCountry(headers(bad),secret),null);
 assert.equal(trustedCountry(headers('TR',other),secret),null);
 assert.equal(trustedCountry(headers('TR'),'short'),null);
 assert.equal(trustedCountry(new Headers({'x-vercel-ip-country':'TR'}),secret),null);
});
test('proxy sends only Vercel production country and server-owned key on exact ingestion path',()=>{
 const req=new Request('https://example.invalid/api/analytics/view',{method:'POST',headers:{'x-vercel-ip-country':'TR','x-krm-analytics-key':other,'x-krm-analytics-country':'US'}});
 const env={VERCEL:'1',VERCEL_ENV:'production',ANALYTICS_GEO_PROXY_SECRET:secret};
 assert.deepEqual(analyticsGeoHeaders(req,['analytics','view'],env),{'x-krm-analytics-key':secret,'x-krm-analytics-country':'TR'});
 for(const path of [['transfers','download'],['analytics','view','extra'],['admin','analytics']])assert.deepEqual(analyticsGeoHeaders(req,path,env),{});
 assert.deepEqual(analyticsGeoHeaders(req,['analytics','view'],{...env,VERCEL_ENV:'preview'}),{});
 assert.deepEqual(analyticsGeoHeaders(req,['analytics','view'],{...env,ANALYTICS_GEO_PROXY_SECRET:''}),{});
});
test('country counters are retained independently, old rows remain unknown, hidden projects excluded',()=>{
 const p='/projects/private|desktop|direct',data={[base]:3,[p]:2},batch={};
 for(const [key,code] of [[base,'TR'],[base,'DE'],[p,'US']]){incrementPrimary(batch,key);incrementCountry(batch,key,code);}
 mergeAnalyticsCounts(data,batch);
 assert.equal(data[base],5);assert.equal(data[p],3);
 const rows=[{day:'2026-12-15',data:JSON.stringify(data)}];
 assert.deepEqual(countryCounts(rows,new Map(),'2026-12-15',5,true),{configured:true,known:2,unknown:3,values:{TR:1,DE:1}});
 const prev=recordedComparison(rows,new Map(),'2026-12-16','7');assert.equal(prev.views,5);
 assert.equal(countryCounts([{day:'2026-12-15',data:JSON.stringify({[base]:3})}],new Map(),'2026-12-15',3,false),null);
});
test('country dimensions never consume the 512 primary slots or create attribution for overflow',()=>{
 const data={},batch={};
 for(let i=0;i<512;i++){const key='/projects/p'+i+'|desktop|direct';incrementPrimary(data,key);incrementCountry(data,key,'TR');}
 assert.equal(Object.keys(data).filter(k=>!isGeoKey(k)).length,512);
 const extra='/projects/extra|desktop|direct';incrementPrimary(batch,extra);incrementCountry(batch,extra,'DE');
 mergeAnalyticsCounts(data,batch);
 assert.equal(data['other|unknown|other'],1);assert(!Object.keys(data).some(k=>k.endsWith('|DE')));
 assert.equal(Object.keys(data).filter(isGeoKey).length,512);
});
test('country aggregation adds no raw address, secret, or visitor identifier',()=>{
 const counts={};incrementPrimary(counts,base);incrementCountry(counts,base,'TR');
 const payload=JSON.stringify(counts);assert(!payload.includes(secret));assert(!payload.includes('ip'));assert.equal(Object.keys(counts).length,2);
});
