function ranked(values){
  const counts=new Map();
  for(const value of values.filter(Boolean)){
    const key=value.trim().toLowerCase();
    if(!key)continue;
    const item=counts.get(key)||{label:value.trim(),n:0};
    item.n++;counts.set(key,item);
  }
  return [...counts.values()].sort((a,b)=>b.n-a.n);
}
export function chapters({projects,picks,popular,year}){
  const find=slug=>projects.find(p=>p.slug===slug);
  const selected=picks.map(find).filter(Boolean),cover=selected[0]||projects[0];
  const countries=ranked(projects.map(p=>p.country));
  const teams=ranked(projects.map(p=>p.team));
  const brands=ranked(projects.flatMap(p=>p.brands)).slice(0,5);
  const colors=ranked(projects.flatMap(p=>[...new Set(p.colors.filter(c=>/^#[0-9a-f]{6}$/i.test(c)).map(c=>c.toUpperCase()))])).slice(0,6);
  const timeline=ranked(projects.filter(p=>p.date.length>=7).map(p=>p.date.slice(5,7))).sort((a,b)=>a.label.localeCompare(b.label));
  const top=popular?.slugs.map(find).filter(Boolean);
  const count=projects.every(p=>Number.isInteger(p.count))?projects.reduce((n,p)=>n+p.count,0):null;
  return [
    {id:'cover',title:'A year in design',image:cover},
    {id:'numbers',title:'The numbers',items:[[projects.length,'Projects'],[count,'Jerseys'],[teams.length,'Teams'],[countries.length,'Countries']].filter(([n])=>n>0),image:projects.at(-1)},
    countries.length&&{id:'map',title:'Around the world',items:countries},
    colors.length&&{id:'colors',title:'Colour study',items:colors},
    brands.length&&{id:'brands',title:'Brand index',items:brands,image:projects[1]||cover},
    top?.length&&{id:'popular',title:'Most viewed',items:top,image:top[0],range:popular.from+' — '+popular.to},
    timeline.length&&{id:'timeline',title:'The timeline',items:timeline},
    ...selected.map((image,i)=>({id:'pick',title:'Editor’s selection',image,rank:i+1})),
    {id:'close',title:'See you in '+(+year+1),image:projects.at(-1)}
  ].filter(Boolean);
}
