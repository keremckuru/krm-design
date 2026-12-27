import {projectReadiness} from './project-readiness.js';
import {brandKey,projectBrands,shareBrand} from './brand-identity.js';
import {validDesignDate} from './design-date.js';
import {instagramPostUrl,projectImageSources} from '../../backend/src/project-content.js';

export const issues={
  description:['Missing description','Açıklama eksik'], colors:['Missing palette','Renk paleti eksik'],
  inspiration:['Missing inspiration','İlham bölümü eksik'], date:['Missing design date','Tasarım tarihi eksik'],
  instagram:['Missing Instagram link','Instagram bağlantısı eksik'],info:['Incomplete details','Temel bilgiler eksik'],
  cover:['Missing cover','Kapak eksik'],duplicate:['Repeated image','Tekrarlanan görsel'],
  broken:['Image failed to load','Yüklenemeyen görsel']
};

export function reviewArchive(projects,failed=new Set()){
  const rows=projects.filter(p=>!p.deleted).map(project=>({
    project, sources:projectImageSources(project), missing:projectReadiness(project).filter(c=>!c.done).map(c=>c.id)
  }));
  const counts=new Map();
  for(const row of rows) for(const src of row.sources) counts.set(src,(counts.get(src)||0)+1);
  for(const row of rows){
    const {project:p,sources,missing}=row;
    if(!p.designDate||!validDesignDate(p.designDate))missing.push('date');
    if(!instagramPostUrl(p.instagramUrl))missing.push('instagram');
    row.duplicate=[...new Set(sources.filter(src=>counts.get(src)>1))];
    row.broken=sources.filter(src=>failed.has(src));
    if(row.duplicate.length)missing.push('duplicate');
    if(row.broken.length)missing.push('broken');
  }
  return rows;
}

export function nextIssue(rows,slug,issue){
  const index=rows.findIndex(row=>row.project.slug===slug);
  return [...rows.slice(index+1),...rows.slice(0,Math.max(index,0))]
    .find(row=>issue==='all'?row.missing.length:row.missing.includes(issue))?.project;
}

const nordic=['sweden','norway','denmark','finland','iceland','isveç','norveç','danimarka','finlandiya','izlanda'];
export function suggestions(project,projects){
  const active=projects.filter(p=>p.images?.length&&!p.deleted);
  const groups=[];
  function add(title,test){
    const members=active.filter(test);
    if(members.length>1&&members.some(p=>p.slug===project.slug))groups.push({title,members});
  }
  const region=p=>nordic.indexOf(brandKey(p.country).replace('i̇','i'));
  add('Nordic Collection',p=>region(p)>=0);
  add('Scandinavian Heritage',p=>region(p)>=0&&region(p)%5<3);
  add('National Teams',p=>p.kind==='National');
  for(const name of projectBrands(project)){
    add(name+' Concepts',p=>p.status==='Concept'&&projectBrands(p).some(b=>brandKey(b)===brandKey(name)));
  }
  const year=project.designDate?.slice(0,4)||project.year;
  if(year)add(year+' Designs',p=>(p.designDate?.slice(0,4)||p.year)===year);
  if(project.team)add(project.team+' Archive',p=>p.team===project.team&&p.country===project.country);
  if(project.country)add(project.country+' Collection',p=>p.country===project.country);
  return groups;
}
export function similarProjects(project,projects){
  return projects.filter(p=>p.slug!==project.slug&&!p.deleted&&p.images?.length)
    .map(p=>({p,score:8*Number(Boolean(p.team)&&p.team===project.team)+4*Number(Boolean(p.country)&&p.country===project.country)+
      2*Number(shareBrand(p,project))+Number(p.kind===project.kind)}))
    .filter(row=>row.score>1).sort((a,b)=>b.score-a.score).slice(0,6).map(row=>row.p);
}

// Only authored fields may be restored. Identity, placement, kit membership,
// publication state, schedule and optimistic locking belong to the current row.
export function restoreVersion(current,old){
  if(!current.slug||old.slug!==current.slug||!Array.isArray(old.images))throw new Error('Invalid version');
  const result={...current};
  for(const key of ['title','team','country','kind','year','brand','status','description','images']){
    result[key]=old[key]??(key==='description'||key==='brand'?'':current[key]);
  }
  for(const key of ['brandIdentity','designDate','designCount','contentBlocks','instagramUrl','imageDimensions','renderViews']){
    result[key]=old[key]??null;
  }
  result.descriptionEmphasis=old.descriptionEmphasis??{lead:false,closing:false};
  // POST merges palette subfields, so explicitly clear colours absent in the snapshot.
  result.palette=old.palette?{primary:null,secondary:null,additional:[],...old.palette}:null;
  return result;
}
