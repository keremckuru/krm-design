'use client';
import {canAcquire,acquisitionState} from '@/lib/acquisition.js';
import {rightsCopy} from '@/lib/acquisition-copy.js';
import './rights.css';
import { T, usePreferences } from '@/components/preferences';
import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {filterPortfolio,portfolioDefaults,facetedPortfolioOptions,portfolioQuery,readPortfolioState,sortLabels} from '@/lib/portfolio-discovery';
import {archiveReturnKey,safeRead,safeWrite,validArchiveReturn} from '@/lib/portfolio-session';
import {designSort,designYear} from '@/lib/design-date';
import dynamic from 'next/dynamic';
import Link from '@/components/site-link';
import { Gallery } from './gallery';
import './creative/creative.css';
import './portfolio-discovery.css';
const Explore=dynamic(()=>import('./creative/archive-explore'));
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
export function ProjectCards({ projects, groupByCountry = false }) {
    const { t,locale } = usePreferences();
    if (groupByCountry) {
        const groups = {};
        for (const p of projects) {
            if (!groups[p.country]) groups[p.country] = [];
            groups[p.country].push(p);
        }
        return <div className="portfolio-grid">
            {Object.entries(groups).map(([c, proj]) => (
                <div key={c} style={{ gridColumn: '1 / -1' }}>
                    <h3 className="country-group-heading"><T>{c}</T></h3>
                    <div className="portfolio-grid">
                        {proj.map(p => <article className="portfolio-card" key={p.slug}><Gallery imageDimensions={p.imageDimensions} images={p.images} title={p.title} compact href={'/projects/' + p.slug} /><Link href={'/projects/' + p.slug} className="card-caption"><span className="eyebrow"><T>{p.country}</T> / <T>{p.status}</T> ↗</span><h2>{p.title}</h2><span className="eyebrow"><T>{p.kind}</T> · {p.year}</span>{acquisitionState(p)&&<span className="rights-caption">{rightsCopy(locale)[p.acquisition.state]}</span>}</Link></article>)}
                    </div>
                </div>
            ))}
        </div>;
    }
    return <div className="portfolio-grid">{projects.map(p => <article className="portfolio-card" key={p.slug}><Gallery imageDimensions={p.imageDimensions} images={p.images} title={p.title} compact href={'/projects/' + p.slug} /><Link href={'/projects/' + p.slug} className="card-caption"><span className="eyebrow"><T>{p.country}</T> / <T>{p.status}</T> ↗</span><h2>{p.title}</h2><span className="eyebrow"><T>{p.kind}</T> · {p.year}</span>{acquisitionState(p)&&<span className="rights-caption">{rightsCopy(locale)[p.acquisition.state]}</span>}</Link></article>)}</div>;
}
export function Archive({projects,initialParams={}}) {
 const {t,locale}=usePreferences(),[state,setState]=useState(()=>readPortfolioState(initialParams,projects)),[density,setDensity]=useState('standard'),exploreButton=useRef(null),current=useRef(state);
 const [filtersOpen,setFiltersOpen]=useState(false);
 current.current=state;
 const options=useMemo(()=>facetedPortfolioOptions(projects,state,locale,t),[projects,state,locale]);
 const shown=useMemo(()=>filterPortfolio(projects,state,locale,t),[projects,state,locale]);
 const pageCount=Math.max(1,Math.ceil(shown.length/(state.view==='explore'?20:36))),page=Math.min(state.page,pageCount);
 const saveScroll=()=>{try{safeWrite(sessionStorage,archiveReturnKey,{url:location.pathname+location.search,y:window.scrollY});history.replaceState({...history.state,krmArchiveScroll:window.scrollY},'',location.href);}catch{}};
 function write(next,replace=false){
   const query=portfolioQuery(next),url='/projects'+(query?'?'+query:'');
   if(location.pathname+location.search!==url){if(!replace)saveScroll();window.history[replace?'replaceState':'pushState']({...window.history.state,krmArchiveScroll:0},'',url);}
 }
 function update(change,replace=false){const next={...current.current,...change,...(!Object.hasOwn(change,'page')?{page:1}:{})};setState(next);current.current=next;write(next,replace);}
 useLayoutEffect(()=>{
   try{const saved=safeRead(localStorage,'krm-grid-density');if(['comfortable','standard','compact'].includes(saved))setDensity(saved);
     const restore=validArchiveReturn(safeRead(sessionStorage,archiveReturnKey));
     if(restore?.url===location.pathname+location.search)requestAnimationFrame(()=>window.scrollTo({top:restore.y,behavior:'instant'}));
   }catch{}
   const pop=()=>{setState(readPortfolioState(new URLSearchParams(location.search),projects));const y=history.state?.krmArchiveScroll;if(Number.isFinite(y))requestAnimationFrame(()=>window.scrollTo({top:y,behavior:'instant'}));};
   const click=event=>{const link=event.target.closest('a[href]');if(link&&/^\/projects\/[a-z0-9-]+(?:[?#]|$)/.test(link.getAttribute('href')||''))saveScroll();};
   window.addEventListener('popstate',pop);window.addEventListener('pagehide',saveScroll);document.addEventListener('click',click,true);
   return()=>{window.removeEventListener('popstate',pop);window.removeEventListener('pagehide',saveScroll);document.removeEventListener('click',click,true);};
 },[projects]);
 useEffect(()=>{const next={...state,page};if(page!==state.page)setState(next);write(next,true);},[page,state]);
 const pageProjects=shown.slice((page-1)*36,page*36);
 const yearGroups=designSort(state.sort)?Map.groupBy(pageProjects,p=>designYear(p.designDate)):null;
 const active=Object.entries(state).filter(([key,value])=>['q','kind','country','team','brand','category','availability'].includes(key)&&value!==portfolioDefaults[key]);
 const reset=()=>update({...portfolioDefaults,view:state.view});
 const exitExplore=()=>{update({view:'grid',page});requestAnimationFrame(()=>exploreButton.current?.focus({preventScroll:true}));};
 return <div className="portfolio-discovery" data-density={density}>
  {(projects.some(canAcquire)||state.availability==='available')&&<button type="button" className="rights-filter" aria-pressed={!!state.availability}
    onClick={()=>update({availability:state.availability?'':'available'})}>{rightsCopy(locale).available}</button>}
  <div className={'filter-bar archive-toolbar'+(filtersOpen?' is-expanded':'')}>
  <div className="archive-search">
    <input aria-label={t('Search projects')} placeholder={t('Search team, project, brand…')} value={state.q} onChange={e=>update({q:e.target.value},true)}/>
    <button type="button" className="archive-filter-toggle" aria-expanded={filtersOpen} aria-controls="archive-filter-panel" onClick={()=>setFiltersOpen(v=>!v)}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d="M4 7h16M4 17h16"/>
        <circle cx="9" cy="7" r="2" fill="var(--paper)"/>
        <circle cx="15" cy="17" r="2" fill="var(--paper)"/>
      </svg>
      {t('Filters')}{active.filter(([k])=>k!=='q').length>0?' ('+active.filter(([k])=>k!=='q').length+')':''}
      <span aria-hidden="true">{filtersOpen?'−':'+'}</span>
    </button>
  </div>

  <div id="archive-filter-panel" className="archive-filter-panel" hidden={!filtersOpen}>
    <div className="filter-tabs">{['All','Club','National'].filter(kind=>options.kind.includes(kind)).map(kind=><button key={kind} aria-pressed={state.kind===kind} onClick={()=>update({kind})}>{t(kind)}</button>)}</div>

    {['country','team','brand'].map(key=><Select key={key} value={state[key]||'__all'} onValueChange={value=>update({[key]:value==='__all'?portfolioDefaults[key]:value})}>
      <SelectTrigger className={key==='brand'?'archive-brand-filter':undefined} aria-label={t({country:'Filter by country',team:'Team',brand:'Brand',category:'Category'}[key])}><SelectValue/></SelectTrigger>
      <SelectContent>
        <SelectItem value={key==='country'?'All countries':'__all'}>{t({country:'All countries',team:'All teams',brand:'All brands',category:'All categories'}[key])}</SelectItem>
        {sortLabels(options[key],locale,key==='country'||key==='category'?t:undefined).map(value=><SelectItem key={value} value={value}>{key==='team'||key==='brand'?value:t(value)}</SelectItem>)}
      </SelectContent>
    </Select>)}

    {state.view==='grid'&&<div className="archive-density">
      <span>{t('Grid density')}</span>
      <div className="creative-mode-bar density-controls" role="group" aria-label={t('Grid density')}>
        {[['comfortable','Comfortable'],['standard','Standard'],['compact','Compact']].map(([value,label])=><button key={value} aria-pressed={density===value} onClick={()=>{setDensity(value);try{safeWrite(localStorage,'krm-grid-density',value);}catch{}}}>{t(label)}</button>)}
      </div>
    </div>}
  </div>

  <div className="archive-sort">
    <Select value={state.sort} onValueChange={sort=>update({sort})}>
      <SelectTrigger aria-label={t('Sort projects')}><SelectValue/></SelectTrigger>
      <SelectContent>
        {[['default','Default Order'],['design-newest','Newest Designs'],['design-oldest','Oldest Designs'],['newest','Recently Added'],...(state.sort==='oldest'?[['oldest','Earliest Added']]:[]),['a-z','A to Z'],['z-a','Z to A'],['country','Group by country']].map(([value,label])=><SelectItem key={value} value={value}>{t(label)}</SelectItem>)}
      </SelectContent>
    </Select>
  </div>

  <div className="creative-mode-bar archive-views" role="group" aria-label={t('Image gallery')}>
    <button aria-pressed={state.view==='grid'} onClick={()=>update({view:'grid',page})}>{t('Grid View')}</button>
    <button ref={exploreButton} aria-pressed={state.view==='explore'} onClick={()=>update({view:'explore',page})}>{t('Explore')}</button>
  </div>

  <div className="portfolio-filter-summary archive-results">
    <p role="status">{t('Results: {shown} of {total}',{shown:shown.length,total:projects.length})}</p>
    <a className="archive-world-link" href="/world">{t('World Index')} ↗</a>
  </div>
  {(active.length>0||state.sort!=='default')&&
    <div className="portfolio-filter-summary archive-active-filters">
      {active.map(([key,value])=><button key={key} onClick={()=>update({[key]:portfolioDefaults[key]})} aria-label={t('Remove filter')+': '+(key==='availability'?rightsCopy(locale).available:t(value))}>{key==='availability'?rightsCopy(locale).available:key==='team'||key==='brand'||key==='q'?value:t(value)} ×</button>)}
      <button onClick={reset}>{t('Clear filters ✕')}</button>
    </div>}
 </div>
 {['newest','oldest'].includes(state.sort)&&<p className="portfolio-sort-note">{t('Projects without a recorded creation date appear last.')}</p>}
{shown.length?state.view==='explore'?<Explore key={portfolioQuery({...state,page:1})} projects={shown} initialPage={page} onPage={page=>update({page})} onExit={exitExplore}/>:<>{yearGroups?[...yearGroups].map(([year,items])=><section className="design-year-group" key={year}><h2>{year?Number(year).toLocaleString(locale,{useGrouping:false}):t('Undated')}</h2><ProjectCards projects={items}/></section>):<ProjectCards projects={pageProjects} groupByCountry={state.sort==='country'}/>}{shown.length>36&&<nav className="creative-controls" aria-label={t('Pagination')}><button aria-label={t('Previous page')} disabled={page===1} onClick={()=>update({page:page-1})}>←</button><span>{page} / {pageCount}</span><button aria-label={t('Next page')} disabled={page===pageCount} onClick={()=>update({page:page+1})}>→</button></nav>}</>:<div className="empty-state"><p>{t('No projects match these filters.')}</p><button onClick={reset}>{t('Clear filters ✕')}</button></div>}
 </div>;
}
