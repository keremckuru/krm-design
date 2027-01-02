export const defaults = {mode:'weekly', pool:[], locks:[], seed:0, covers:true};
export const visible = p => p.published !== false && !p.deleted && p.homepage !== false && p.images?.length;
export const eligible = p => visible(p) && p.images.length >= 3;
const key = s => s.trim().toLowerCase();

export function fits(p, chosen) {
  return !chosen.some(q=>q && (q.slug===p.slug || key(q.team)===key(p.team))) &&
    chosen.filter(q=>q && key(q.country)===key(p.country)).length < 2;
}

function rank(seed,slug) {
  let h=2166136261;
  for(const ch of seed+':'+slug) h=Math.imul(h^ch.charCodeAt(0),16777619);
  return (h ^ (h>>>16))>>>0;
}

export function rotation(projects, config, context) {
  const {week, history={}, popular=[], current=[]}=context;
  const {mode,pool,locks,seed,covers,edition}=config;
  const all=projects.filter(visible);
  if(mode==='manual')return all.slice(0,6).map(p=>({slug:p.slug,cover:0}));
  const allowed=new Set(pool);
  const candidates=all.filter(p=>eligible(p)&&(!allowed.size||allowed.has(p.slug)));
  const byId=new Map(candidates.map(p=>[p.slug,p]));
  if(!candidates.length&&!pool.length)return all.slice(0,6).map(p=>({slug:p.slug,cover:0}));
  const slots=Array(6).fill(null);
  function place(slugs) {
    slugs.forEach((slug,i)=>{
      const p=byId.get(slug);
      if(i<6&&!slots[i]&&p&&fits(p,slots))slots[i]=p;
    });
  }
  place(locks);
  if(edition?.week===week)place(edition.slugs);
  place(current);
  const random=p=>rank(week+'-'+seed,p.slug);
  const views=new Map(popular.map((slug,i)=>[slug,i]));
  const recent=p=>Date.parse(p.createdAt||p.designDate)||0;
  const last=p=>history[p.slug]?.week??-1;
  for(let i=0;i<6;i++){
    if(slots[i])continue;
    const options=candidates.filter(p=>fits(p,slots));
    if(!options.length)break;
    const count=kind=>slots.filter(p=>p?.kind===kind).length;
    const score=p=>[
      Number(last(p)===week-1), Number(count(p.kind)>=3),
      seed && edition?.week===week ? 0 : i===1 ? -recent(p) : i===2 ? (views.get(p.slug)??Infinity) :
        i===4 ? last(p) : i===3 ? -Math.min(8,p.images.length) : 0,
      random(p)
    ];
    const scored=options.map(p=>({p,score:score(p)}));
    scored.sort((a,b)=>{
      for(let j=0;j<a.score.length;j++)if(a.score[j]!==b.score[j])return a.score[j]-b.score[j];
      return a.p.slug.localeCompare(b.p.slug);
    });
    slots[i]=scored[0].p;
  }
  return slots.map(p=>{
    if(!p)return null;
    const prior=Object.hasOwn(history,p.slug)?history[p.slug]:null;
    const cover=covers&&prior ? (prior.cover+1)%3 : 0;
    return {slug:p.slug,cover};
  });
}

export function galleryProjects(projects,selection) {
  if(!selection)return projects.filter(visible).slice(0,6);
  const byId=new Map(projects.filter(visible).map(p=>[p.slug,p]));
  return selection.filter(Boolean).flatMap(({slug,cover})=>{
    const p=byId.get(slug);
    if(!p)return [];
    const images=p.images.slice(0,3);
    if(images[cover])images.unshift(...images.splice(cover,1));
    return [{...p,images}];
  });
}
