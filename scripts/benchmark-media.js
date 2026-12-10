import { parseArgs } from 'node:util';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const percentile = (values,p) => {const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.max(0,Math.ceil(p*sorted.length)-1)];};
const median = values => {const a=[...values].sort((x,y)=>x-y),m=Math.floor(a.length/2);return a.length%2?a[m]:(a[m-1]+a[m])/2;};
export async function benchmarkMedia(targets,{samples=12,concurrency=1,warmup=1,phase='warm',allowRemote=false}={}) {
  if(!Array.isArray(targets)||targets.length<1||targets.length>16)throw Error('Select 1–16 targets.');
  if(phase==='cold' && (samples!==1||concurrency!==1||warmup!==0))throw Error('Cold measurements require exactly one request without warmup.');
  if(!Number.isInteger(samples)||samples<1||samples>100||!Number.isInteger(concurrency)||concurrency<1||concurrency>12||!Number.isInteger(warmup)||warmup<0||warmup>5||!['warm','cold'].includes(phase))throw Error('Invalid benchmark limits.');
  for(const t of targets){const url=new URL(t.url);if(!/^[a-z0-9-]{1,32}$/.test(t.label)||url.username||url.password||!['http:','https:'].includes(url.protocol)||(!allowRemote&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname)))throw Error('Remote benchmarking requires explicit authorization.');}
  const results=[];
  for(const target of targets) {
    async function measure() {
      const started=performance.now();
      try {
        const response=await fetch(target.url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(30000)});
        const headersAt=performance.now();
        let size=0,firstByteAt;
        const reader=response.body?.getReader();
        if(reader)try{while(true){const r=await reader.read();if(r.done)break;firstByteAt??=performance.now();size+=r.value.byteLength;if(size>8*1024*1024)throw Error('Body limit');}}finally{await reader.cancel().catch(()=>{});}
        const end=performance.now();
        if(response.status!==200 || !response.headers.get('content-type')?.startsWith('image/') || (target.expectedBytes!==undefined && size!==target.expectedBytes)) return {ok:false,status:response.status};
        const timing={};
        for(const part of (response.headers.get('server-timing')||'').split(',')) {
          const m=part.trim().match(/^(auth|object|integrity|r2receive|r2integrity|transform|proxy|queue|bytecache);dur=([0-9.]+)$/);
          if(m && Number.isFinite(Number(m[2])))timing[m[1]]=Number(m[2]);
        }
        return {ok:true,bytes:size,ttfb:headersAt-started,firstBody:(firstByteAt??headersAt)-started,download:end-headersAt,total:end-started,timing,cacheHit:(response.headers.get('server-timing')||'').includes('bytecache;desc="hit"')};
      }catch{return {ok:false,status:0};} // Never serialize credential-bearing URLs/errors.
    }
    let warmupFailures=0;
    for(let i=0;i<warmup;i++)if(!(await measure()).ok)warmupFailures++;
    const observations=[];let next=0;
    await Promise.all(Array.from({length:Math.min(concurrency,samples)},async()=>{while(next++<samples)observations.push(await measure());}));
    const good=observations.filter(r=>r.ok),metrics={};
    for(const metric of ['ttfb','firstBody','download','total'])metrics[metric+'Ms']=good.length?{median:median(good.map(r=>r[metric])),p95:percentile(good.map(r=>r[metric]),.95)}:null;
    const serverTimingMs={};
    for(const metric of new Set(good.flatMap(r=>Object.keys(r.timing)))){const values=good.filter(r=>r.timing[metric]!==undefined).map(r=>r.timing[metric]);serverTimingMs[metric]={median:median(values),p95:percentile(values,.95)};}
    results.push({label:target.label,phase,concurrency,samples,warmupFailures,success:good.length,failed:samples-good.length,bytes:good.reduce((n,r)=>n+r.bytes,0),cacheHits:good.filter(r=>r.cacheHit).length,...metrics,serverTimingMs});
  }
  return results;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const {values:o}=parseArgs({options:{targets:{type:'string'},samples:{type:'string'},concurrency:{type:'string'},warmup:{type:'string'},phase:{type:'string'},'allow-remote':{type:'boolean'}}});
    const targets=JSON.parse(await readFile(o.targets,'utf8'));
    console.log(JSON.stringify(await benchmarkMedia(targets,{samples:Number(o.samples||12),concurrency:Number(o.concurrency||1),warmup:Number(o.warmup??1),phase:o.phase||'warm',allowRemote:o['allow-remote']}),null,2));
  }catch{console.error('Benchmark refused or unavailable. Check private targets, limits and explicit remote authorization.');process.exitCode=1;}
}
