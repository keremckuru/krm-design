import {z} from 'zod';
// Keep private notes out of project JSON: even a rollback to an older public
// catalog serializer cannot expose them. The existing meta table is sufficient.
const prefix='publicationNotes:';
export const publicationNotesSchema=z.object({caption:z.string().max(2200),music:z.string().max(1000)}).strict().nullable().optional();
function parse(value){try{const result=publicationNotesSchema.safeParse(JSON.parse(value));return result.success&&result.data?result.data:undefined;}catch{return undefined;}}
export async function loadPublicationNotes(db){
 const rows=await db.prepare("SELECT key,value FROM meta WHERE key LIKE 'publicationNotes:%'").all();
 return new Map(rows.map(row=>[row.key.slice(prefix.length),parse(row.value)]).filter(([,value])=>value));
}
export async function readPublicationNotes(db,slug){const row=await db.prepare('SELECT value FROM meta WHERE key=?').get(prefix+slug);return row?parse(row.value):undefined;}
export async function savePublicationNotes(db,slug,value){
 if(value===undefined)return;
 const key=prefix+slug;
 if(!value||(!value.caption.trim()&&!value.music.trim())){await db.prepare('DELETE FROM meta WHERE key=?').run(key);return;}
 await db.prepare('INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(value));
}
export function withPublicationNotes(project,notes){return notes?{...project,publicationNotes:notes}:project;}
