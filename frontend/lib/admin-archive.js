export function archiveProjects(list, query, category, status, sort) {
  const q=query.trim().toLocaleLowerCase();
  const results=list.filter(p=>(!q||[p.title,p.team,p.country,p.brand].some(v=>v?.toLocaleLowerCase().includes(q)))&&(category==='All'||p.kind===category)&&(status==='All'||(status==='Published'?p.published:status==='Scheduled'?!p.published&&!!p.scheduledAt:!p.published&&!p.scheduledAt)));
  if(sort==='Newest'||sort==='Oldest') results.sort((a,b)=>{
    const x=Date.parse(a.createdAt),y=Date.parse(b.createdAt);
    if(!Number.isFinite(x)||!Number.isFinite(y))return Number.isFinite(x)?-1:Number.isFinite(y)?1:a.slug.localeCompare(b.slug);
    return (sort==='Newest'?y-x:x-y)||a.slug.localeCompare(b.slug);
  });
  if(sort==='A–Z'||sort==='Z–A')results.sort((a,b)=>(sort==='A–Z'?1:-1)*a.title.localeCompare(b.title)||a.slug.localeCompare(b.slug));
  return results;
}
