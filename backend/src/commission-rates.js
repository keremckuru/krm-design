import {z} from 'zod';
import {kitServices,imageCounts} from '../../frontend/lib/quote-brief.js';

const amount=z.number().int().min(1).max(99999999);
const prices=keys=>z.object(Object.fromEntries(keys.map(k=>[k,amount]))).strict();
const rates=z.object({
  kits:prices(kitServices),images:prices(imageCounts),
  priorityPercent:z.number().int().min(0).max(100)
}).strict();
const change=z.object({revision:z.number().int().nonnegative(),rates}).strict();

export async function rateBook(db){
  const row=await db.prepare("SELECT value FROM meta WHERE key='commissionRates'").get();
  if(row)return JSON.parse(row.value);
  let initial;
  try{initial=JSON.parse(process.env.KRM_QUOTE_RATES||'{}');}catch{initial={};}
  return {revision:0,rates:{kits:initial?.kits||{},images:initial?.images||{},priorityPercent:initial?.priorityPercent??0}};
}

// Called only after requireAdmin. Serialize changes with new inquiry snapshots.
export async function editRates(req,{db,json,parseBody,fail}){
  if(req.method==='GET')return json(await rateBook(db));
  if(req.method!=='PATCH')fail(405,'Method not allowed.');
  const next=change.parse(await parseBody(req));
  return db.transaction(async()=>{
    const current=await rateBook(db);
    if(next.revision!==current.revision)fail(409,'Refresh rates.');
    next.revision++;
    await db.prepare("INSERT INTO meta(key,value) VALUES('commissionRates',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(JSON.stringify(next));
    return json(next);
  });
}
