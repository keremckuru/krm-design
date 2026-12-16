// Explicit membership: never infer a kit set from titles, dates or team names.
export const kitRoles=['home','away','third','fourth','alternate','goalkeeper','special'];
export const kitRoleLabels={home:'Home kit',away:'Away kit',third:'Third kit',fourth:'Fourth kit',alternate:'Alternative kit',goalkeeper:'Goalkeeper kit',special:'Special edition kit'};
export const kitCollectionId=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const kitCollectionTitleLimit=120;
export function kitCollectionError(value){
  if(value===null||value===undefined)return '';
  if(typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['id','title','role'].includes(k))||typeof value.id!=='string'||!kitCollectionId.test(value.id))return 'Select a valid kit collection.';
  if(typeof value.title!=='string'||!value.title.trim()||value.title.trim().length>kitCollectionTitleLimit)return 'Enter a collection name (1–120 characters).';
  if(!kitRoles.includes(value.role))return 'Choose the kit type.';
  return '';
}
export function validKitCollection(value){
  return !!value&&!kitCollectionError(value);
}
const compare=(a,b)=>a<b?-1:a>b?1:0;
const memberOrder=(a,b)=>kitRoles.indexOf(a.kitCollection.role)-kitRoles.indexOf(b.kitCollection.role)||compare(a.slug,b.slug);

// All titles are user-authored. The ID, not the title, identifies the group.
// A mismatched imported group is never merged into a public collection.
export function publicKitCollection(project,catalog){
  const collection=project?.kitCollection;
  if(project?.published!==true||project.deleted||!validKitCollection(collection)||!Array.isArray(catalog))return null;
  const seen=new Set();
  const members=catalog.filter(row=>{
    const c=row?.kitCollection;
    if(row?.published!==true||row.deleted||typeof row.slug!=='string'||!(/^[a-z0-9-]{1,100}$/).test(row.slug)||!validKitCollection(c)||c.id!==collection.id||c.title!==collection.title||seen.has(row.slug))return false;
    seen.add(row.slug);return true;
  }).sort(memberOrder);
  if(members.length<2||!members.some(row=>row.slug===project.slug))return null;
  return {title:collection.title,members};
}

// Active admin suggestions include drafts but never automatically join a group.
export function kitCollectionOptions(projects,current){
  const groups=new Map();
  for(const project of Array.isArray(projects)?projects:[]){
    if(!project||project.deleted||!validKitCollection(project.kitCollection))continue;
    const c=project.kitCollection;
    if(!groups.has(c.id))groups.set(c.id,{id:c.id,title:c.title,members:[]});
    const group=groups.get(c.id);
    if(!group.members.some(item=>item.slug===project.slug))group.members.push(project);
  }
  const sortPriority=group=>group.members.some(p=>p.team===current?.team&&p.country===current?.country)?0:1;
  return [...groups.values()].sort((a,b)=>sortPriority(a)-sortPriority(b)||compare(a.title,b.title)||compare(a.id,b.id));
}
