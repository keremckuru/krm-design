import {brandIdentityError, brandDisplay, projectBrandIdentity} from './brand-identity.js';
import {validDesignDate} from './design-date.js';
import {kitCollectionError} from './kit-collections.js';
import {paletteInputValid} from './palette-colours.js';
import {instagramPostUrl} from '../../backend/src/project-content.js';

const fail = field => { throw new Error(field); };
const shape = (object, keys, label) => {
  if (!object || typeof object !== 'object' || Array.isArray(object)) fail(label);
  for (const key of Object.keys(object)) if (!keys.includes(key)) fail(label + '.' + key.slice(0,60));
};
const string = (s, length, field, required=false) => {
  if (typeof s !== 'string' || s.length > length || (required && !s.trim())) fail(field);
  return s.trim();
};
export function slugify(name) {
  return name.normalize('NFKD').replace(/\p{Mark}/gu,'').toLowerCase()
    .replaceAll('ı','i').replaceAll('ø','o').replaceAll('ß','ss').replaceAll('æ','ae')
    .replace(/[^a-z0-9]+/g,'-').slice(0,100).replace(/^-+|-+$/g,'');
}
export function metadata(input) {
  const data={};
  for (const [key,max] of Object.entries({title:150,team:100,country:100,description:10000,brand:150})) {
    if (Object.hasOwn(input,key)) data[key]=string(input[key],max,key,!['description','brand'].includes(key));
  }
  if ('brand' in data) {
    data.brandIdentity=projectBrandIdentity({brand:data.brand});
    if (brandIdentityError(data.brandIdentity)) fail('brand');
    data.brand=brandDisplay(data.brandIdentity);
  }
  if ('year' in input) {
    data.year=String(input.year);
    if (!['number','string'].includes(typeof input.year)||!/^\d{4}$/.test(data.year)) fail('year');
  }
  for (const [key,options] of Object.entries({kind:['Club','National'],status:['Concept','Commissioned','Produced']})) {
    if (key in input) {
      if (!options.includes(input[key])) fail(key);
      data[key]=input[key];
    }
  }
  return data;
}

// Whitelist authored fields only. Imported content cannot refer to stored media,
// change an existing URL or grant itself a publication state or revision.
export function parseStudioJSON(raw) {
  if (raw.length>250000) fail('JSON (250 KB)');
  let input;
  try { input=JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')); }
  catch { fail('JSON'); }
  const allowed=['title','slug','team','country','kind','brand','year','status','description','designDate',
    'designCount','instagramUrl','palette','inspiration','kitCollection'];
  shape(input,allowed,'JSON');
  if (!Object.keys(input).length) fail('JSON');
  const out=metadata(input);
  if ('slug' in input) {
    if (typeof input.slug!=='string'||!/^([a-z0-9]+-)*[a-z0-9]+$/.test(input.slug)||input.slug.length>100) fail('slug');
    out.slug=input.slug;
  }
  if ('designDate' in input) {
    if (!validDesignDate(input.designDate)) fail('designDate');
    out.designDate=input.designDate;
  }
  if ('designCount' in input) {
    if (!Number.isInteger(input.designCount)||input.designCount<0||input.designCount>10000) fail('designCount');
    out.designCount=input.designCount;
  }
  if ('instagramUrl' in input) {
    out.instagramUrl=instagramPostUrl(input.instagramUrl);
    if (!out.instagramUrl) fail('instagramUrl');
  }
  if ('kitCollection' in input) {
    if (!input.kitCollection || kitCollectionError(input.kitCollection)) fail('kitCollection');
    out.kitCollection=input.kitCollection;
  }
  if ('palette' in input) {
    const palette=input.palette;
    shape(palette,['primary','secondary','additional'],'palette');
    if (!Object.keys(palette).length||!paletteInputValid(palette)) fail('palette');
    for (const [key,value] of Object.entries(palette)) {
      if (key==='additional' ? !Array.isArray(value) : !value) fail('palette.'+key);
    }
    out.palette=palette;
  }
  if ('inspiration' in input) {
    if (!Array.isArray(input.inspiration)||!input.inspiration.length||input.inspiration.length>20) fail('inspiration');
    out.contentBlocks=input.inspiration.map((block,i)=>{
      const label='inspiration['+i+']';
      shape(block,['heading','description'],label);
      return {category:'Inspiration',heading:string(block.heading,200,label+'.heading',true),
        description:string(block.description,10000,label+'.description',true),images:[]};
    });
  }
  return out;
}

export function mergeImport(project,patch,original) {
  const next={...project,...patch};
  if (original) next.slug=original;
  else if (!next.slug && next.title) next.slug=slugify(next.title);
  if (patch.palette) next.palette={...project.palette,...patch.palette};
  if (patch.contentBlocks) {
    next.contentBlocks=[...(project.contentBlocks||[]),...patch.contentBlocks];
    if (next.contentBlocks.length>20) fail('inspiration (20)');
  }
  return next;
}

export function projectTemplate(project) {
  const {brand,kind,year,status,team,country}=project;
  return metadata({brand,kind,year,status,...(team?.trim()?{team}:{}),...(country?.trim()?{country}:{})});
}

export function nextDraft(items,original) {
  const start=items.findIndex(item=>item.slug===original);
  const ordered=[...items.slice(start+1),...items.slice(0,Math.max(0,start))];
  return ordered.find(item=>item.slug!==original&&!item.published&&!item.scheduledAt&&!item.deleted);
}
const order=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
export const sortedFiles=files=>Array.from(files).sort((a,b)=>order.compare(a.name,b.name));
export function groupFiles(entries) {
  const folders=new Map();
  for (const {file,path} of entries) {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)||path.split('/').some(part=>part.startsWith('.')||part==='__MACOSX')) continue;
    const directory=path.split('/').slice(0,-1).join('/');
    if (!folders.has(directory)) folders.set(directory,[]);
    folders.get(directory).push(file);
  }
  if (!folders.size) fail('Choose JPG, PNG or WebP files.');
  return Array.from(folders,([folder,files])=>{
    const title=folder.split('/').pop()||files[0].name.replace(/\.[^.]+$/,'');
    return {folder,title,slug:slugify(title),files:sortedFiles(files)};
  }).sort((a,b)=>order.compare(a.folder,b.folder));
}
export async function droppedFiles(transfer) {
  // File system handles must be acquired synchronously in the drop event.
  const roots=Array.from(transfer.items||[],item=>item.webkitGetAsEntry?.()).filter(Boolean);
  if (!roots.length) return Array.from(transfer.files,file=>({file,path:file.webkitRelativePath||file.name}));
  const result=[];
  async function visit(entry,path) {
    if (entry.isFile) {
      const file=await new Promise((resolve,reject)=>entry.file(resolve,reject));
      result.push({file,path:path+file.name});
    } else if (entry.isDirectory) {
      const reader=entry.createReader();
      while (true) {
        const children=await new Promise((resolve,reject)=>reader.readEntries(resolve,reject));
        if (!children.length) break;
        for(const child of children) await visit(child,path+entry.name+'/');
      }
    }
  }
  for(const root of roots) await visit(root,'');
  return result;
}
export function batchMetadata(row,defaults) {
  const fields=metadata({title:row.title,team:row.team??defaults.team,country:row.country??defaults.country,
    brand:row.brand??defaults.brand,kind:row.kind??defaults.kind,year:row.year??defaults.year});
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(row.slug)||row.slug.length>100) fail('slug');
  if (!row.files.length||row.files.length>30||row.files.some(f=>f.size>12*1024*1024||!f.size)) fail('1–30 JPG / PNG / WebP · 12 MB');
  return {...fields,slug:row.slug,description:'',status:'Concept',featured:false,published:false,homepage:true};
}
export async function createFolderDraft(data,files,cache,transfer,save,progress) {
  const images=[],imageDimensions={};
  for (const file of files) {
    progress(file.name);
    if (!cache.has(file)) cache.set(file,await transfer(file));
    const {url,width,height}=cache.get(file);
    if (!images.includes(url)) images.push(url);
    if (width&&height) imageDimensions[url]={width,height};
  }
  return save({...data,images,imageDimensions,published:false,scheduledAt:null});
}

export function freshHistory(value){return {value,past:[],future:[]};}
export function editorChange(history,action){
  const {past,value,future}=history;
  if(action.type==='reset')return freshHistory(action.value);
  if(action.type==='undo')return past.length?{past:past.slice(0,-1),value:past.at(-1),future:[value,...future]}:history;
  if(action.type==='redo')return future.length?{past:[...past,value],value:future[0],future:future.slice(1)}:history;
  const next=typeof action.value==='function'?action.value(value):action.value;
  if(action.type==='sync')return {...history,value:next};
  const merge=action.input && history.input===action.input && action.time-history.time<750;
  return {past:merge?past:[...past.slice(-39),value],value:next,future:[],input:action.input,time:action.time};
}

export function readWorkspace(raw){
  let data;
  try {data=JSON.parse(raw);}catch{return null;}
  if (!data||typeof data!=='object')return null;
  const select=(key,values)=>values.includes(data[key])?data[key]:values[0];
  const offset=v=>Number.isFinite(v)&&v>=0?v:0;
  return {
    slug:typeof data.slug==='string'?data.slug:'',
    search:typeof data.search==='string'?data.search:'',
    category:select('category',['All','Club','National']),
    status:select('status',['All','Published','Draft','Scheduled']),
    sort:select('sort',['Portfolio order','Newest','Oldest','A–Z','Z–A']),
    date:typeof data.date==='string'&&/^(unknown|\d{4})$/.test(data.date)?data.date:'',
    collapsed:data.collapsed===true,filters:data.filters===true,advanced:data.advanced===true,
    sidebar:offset(data.sidebar),scroll:offset(data.scroll),
    sections:Array.isArray(data.sections)?data.sections.filter(Number.isInteger):[]
  };
}
