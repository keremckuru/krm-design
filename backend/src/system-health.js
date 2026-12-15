// Read-only, authenticated, bounded to a single known object. No provider-wide claims.
export function createSystemHealth({db,storage,auth,json,fail,now=()=>Date.now()}){
 return async function systemHealth(req){
  await auth.requireAdmin(req);
  if(req.method!=='GET')fail(405,'Method not allowed.');
  let database='unknown',media='unknown',reason='not-checked';
  try{const value=await db.prepare('SELECT 1 AS ok').get();database=value?.ok===1?'ok':'unknown';}catch{database='unknown';}
  if(database==='ok'){
   try{
    const sample=await db.prepare("SELECT key FROM storage_objects WHERE variant='full' ORDER BY key LIMIT 1").get();
    if(!sample){reason='no-sample';}
    else if(await storage.exists(sample.key)){media='ok';reason='sample-found';}
    else{media='warning';reason='sample-missing';}
   }catch{reason='check-failed';}
  }
  return json({backend:'ok',database,storage:media,storageReason:reason,checkedAt:new Date(now()).toISOString()});
 };
}
