import {createHash,randomBytes} from 'node:crypto';
import {z} from 'zod';
import {stringField} from '../validation.js';

const digest=key=>createHash('sha256').update(key).digest('hex');
const mediaKey=id=>'review:'+id;
const text=max=>stringField({trim:true,max});
export const reviewChange=z.object({review:z.discriminatedUnion('action',[
  z.object({action:z.literal('publish'),title:stringField({trim:true,min:1,max:150}),note:text(1000),
    images:z.array(z.string().max(750000).regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/)).min(1).max(4)
      .refine(arr=>arr.reduce((n,x)=>n+x.length,0)<=750000)}).strict(),
  z.object({action:z.literal('rotate')}).strict(),z.object({action:z.literal('revoke')}).strict()
])}).strict();
const request=z.object({id:z.uuid(),key:z.string().regex(/^[0-9a-f]{64}$/),
  action:z.enum(['view','approve','revise']),note:text(1800).optional()}).strict();

export async function changeReview(db,row,cmd,fail){
  const old=row.review;
  if(cmd.action==='revoke'){
    await db.prepare('DELETE FROM meta WHERE key=?').run(mediaKey(row.id));
    return {review:{...old,hash:null,expires:0}};
  }
  if(row.folder!=='inbox'||row.prospect||row.status==='declined')fail(409,'Not available.');
  const key=randomBytes(32).toString('hex');
  const access={hash:digest(key),expires:Date.now()+14*86400000};
  if(cmd.action==='rotate'){
    if(!old?.hash)fail(409,'No preview.');
    return {review:{...old,...access},key};
  }
  // Only the latest version retains images. Previous responses are private.
  const history=old?.history||[];
  if(old?.response)history.push({version:old.version,title:old.title,...old.response});
  await db.prepare('INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
    .run(mediaKey(row.id),JSON.stringify(cmd.images));
  return {key,review:{...access,title:cmd.title,note:cmd.note,version:(old?.version||0)+1,
    count:cmd.images.length,history:history.slice(-20)}};
}

export async function clientReview(req,{db,parseBody,json,fail}){
  const {id,key,action,note=''}=request.parse(await parseBody(req));
  if(action==='revise'&&!note)fail(400,'Feedback required.');
  return db.transaction(async()=>{
    const row=await db.prepare('SELECT data,status FROM inquiries WHERE id=?').get(id);
    const data=row&&JSON.parse(row.data);
    const studio=data?.studio;
    const review=studio?.review;
    if(!review||review.hash!==digest(key)||review.expires<=Date.now()||
       (studio.folder||'inbox')!=='inbox'||row.status==='declined')fail(404,'Unavailable.');
    if(action!=='view'){
      if(review.response)fail(409,'Already reviewed.');
      review.response={action,note,at:new Date().toISOString()};
      studio.read=false;
      studio.revision=(studio.revision||0)+1;
      await db.prepare('UPDATE inquiries SET data=? WHERE id=?').run(JSON.stringify(data),id);
      return json(review.response);
    }
    const media=await db.prepare('SELECT value FROM meta WHERE key=?').get(mediaKey(id));
    if(!media)fail(404,'Unavailable.');
    const {title,note:message,version,response,expires}=review;
    return json({title,note:message,version,response,expires,images:JSON.parse(media.value)});
  });
}
