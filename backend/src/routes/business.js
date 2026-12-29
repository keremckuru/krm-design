import {kitServices,visualService,imageCounts} from '../../../frontend/lib/quote-brief.js';
import {editRates} from '../commission-rates.js';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {stringField} from '../validation.js';

const date=z.union([z.literal(''),z.iso.date()]);
const amount=z.number().int().min(0).max(9999999999);
const fields=z.object({
  status:z.enum(['new','contacted','negotiating','in_progress','completed','declined']),
  folder:z.enum(['inbox','archive','trash']),read:z.boolean(),notes:stringField({max:5000}),
  due:date,reminder:date,workTitle:stringField({trim:true,max:150}),team:stringField({trim:true,max:100}),
  campaign:z.string().regex(/^[a-z0-9-]{0,100}$/),
  currency:z.enum(['EUR','USD','TRY','GBP']),quantity:z.number().int().min(1).max(100),
  quoteScope:z.object({service:z.enum([...kitServices,visualService]),priority:z.boolean(),
    images:z.number().int().refine(n=>n===0||imageCounts.includes(n))}).strict()
    .refine(s=>s.service!==visualService||s.images>0),
  unit:amount,extras:amount,discount:amount,paid:z.number().int().min(0).max(1009999999899)
}).strict();
const update=z.object({revision:z.number().int().nonnegative(),changes:fields.partial()}).strict();
const contact=z.object({name:stringField({trim:true,min:1,max:120}),email:z.email().max(200),
  company:stringField({trim:true,max:150}),service:stringField({trim:true,min:1,max:80}),message:stringField({max:8000})}).strict();
const defaults={campaign:'',folder:'inbox',read:false,notes:'',due:'',reminder:'',team:'',workTitle:'',
  currency:'EUR',quantity:1,unit:0,extras:0,discount:0,paid:0,revision:0};
function item(row){
  const {studio,...brief}=JSON.parse(row.data);
  return {...brief,...defaults,...studio,id:row.id,created:row.created,status:row.status};
}

export function createBusinessModule({db,auth,json,parseBody,fail}){
  // All routes are authenticated before parsing even a cursor or request body.
  return async function business(req,url,id){
    await auth.requireAdmin(req);
    if(id==='rates')return editRates(req,{db,json,parseBody,fail});
    if(!id&&req.method==='GET'){
      const before=url.searchParams.get('before');
      let rows;
      if(before!==null){
        const cursor=z.uuid().parse(before);
        const anchor=await db.prepare('SELECT created FROM inquiries WHERE id=?').get(cursor);
        if(!anchor)fail(409,'Refresh inbox.');
        rows=await db.prepare('SELECT id,data,created,status FROM inquiries WHERE (created,id)<(?,?) ORDER BY created DESC,id DESC LIMIT 76').all(anchor.created,cursor);
      }else rows=await db.prepare('SELECT id,data,created,status FROM inquiries ORDER BY created DESC,id DESC LIMIT 76').all();
      return json({items:rows.slice(0,75).map(item),next:rows.length>75?rows[74].id:null});
    }
    if(!id&&req.method==='POST'){
      const brief=contact.parse(await parseBody(req));
      const row={id:randomUUID(),status:'new',created:new Date().toISOString(),data:JSON.stringify({...brief,budget:'',deadline:'',website:'',studio:{manual:true,read:true}})};
      await db.prepare('INSERT INTO inquiries(id,data,created,status,fingerprint) VALUES(?,?,?,?,?)')
        .run(row.id,row.data,row.created,row.status,'manual:'+row.id);
      return json(item(row),201);
    }
    if(!id||!['PATCH','DELETE'].includes(req.method))fail(405,'Method not allowed.');
    z.uuid().parse(id);
    const removing=req.method==='DELETE';
    const input=removing?{revision:z.coerce.number().int().positive().parse(url.searchParams.get('revision'))}:update.parse(await parseBody(req));
    return db.transaction(async()=>{
      const row=await db.prepare('SELECT id,data,created,status FROM inquiries WHERE id=?').get(id);
      if(!row)fail(404,'Inquiry not found.');
      const before=item(row);
      if(before.revision!==input.revision)fail(409,'Refresh inbox.');
      if(removing){
        if(before.folder!=='trash')fail(409,'Move to trash first.');
        await db.prepare('DELETE FROM inquiries WHERE id=?').run(id);
        return json({ok:true});
      }
      const data=JSON.parse(row.data);
      const {status=before.status,...patch}=input.changes;
      const next={...before,...patch};
      if(next.unit*next.quantity+next.extras-next.discount<next.paid)fail(400,'Check amounts.');
      if(next.reminder&&next.due&&next.reminder>next.due)fail(400,'Check reminder.');
      if(before.paid>0&&before.currency!==next.currency)fail(400,'Clear payments before changing currency.');
      data.studio={...data.studio,...patch,revision:before.revision+1};
      const encoded=JSON.stringify(data);
      await db.prepare('UPDATE inquiries SET data=?,status=? WHERE id=?').run(encoded,status,id);
      return json(item({...row,data:encoded,status}));
    });
  };
}
