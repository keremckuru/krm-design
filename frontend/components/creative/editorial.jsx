'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {usePreferences} from '@/components/preferences';
import {useAutonomousMotion} from '@/components/motion-preferences';
import {Artwork,Credit,Empty,useStageKeys,useDimensions} from './shared';
import {wrap} from '@/lib/creative';
import './creative.css';
export default function Editorial({projects}){
 const {t}=usePreferences(),[index,setIndex]=useState(0),ref=useRef(null),running=useAutonomousMotion(ref),p=projects[index],dimensions=useDimensions(p?.images?.[0],p?.imageDimensions?.[p?.images?.[0]]);
 const previous=useCallback(()=>setIndex(i=>wrap(i-1,projects.length)),[projects.length]),next=useCallback(()=>setIndex(i=>wrap(i+1,projects.length)),[projects.length]);useStageKeys(ref,previous,next);
 useEffect(()=>{if(!running||!ref.current)return;const animations=[...ref.current.querySelectorAll('[data-editorial-reveal]')].map((el,i)=>el.animate([{opacity:0,transform:`translateY(${i%2?24:40}px)`},{opacity:1,transform:'none'}],{duration:680,delay:i*55,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'}));return()=>animations.forEach(a=>a.cancel());},[index,running]);
 if(!p)return <Empty/>;
 const headlines=[['Beyond','the game.'],['Worn with','feeling.'],['A different','field.']],href='/projects/'+p.slug;
 return <div ref={ref} className="creative-editorial creative-surface" tabIndex={0} role="region" aria-label={t('Editorial')}>
 <div className="creative-editorial-composition" data-layout={index%3} data-landscape={Boolean(p.imageDimensions?.[p.images?.[0]]&&dimensions.width>dimensions.height)}>
 <div className="creative-editorial-type" data-editorial-reveal><span className="eyebrow">{t(p.country)} / {p.year}</span><h2>{t(headlines[index%3][0])}<br/><em>{t(headlines[index%3][1])}</em></h2><span className="creative-editorial-number">{String(index+1).padStart(2,'0')}<small> / {projects.length}</small></span></div>
 <a className="creative-editorial-main" data-editorial-reveal data-project-cover={p.slug} href={href} aria-label={t('View project')+' — '+p.title}><Artwork key={p.images?.[0]||p.slug} project={p} loading="eager"/><Credit project={p}/></a>
 <div className="creative-editorial-support" data-editorial-reveal>{[1,2].map((imageIndex,i)=><a key={imageIndex} href={href} aria-label={t('Material detail')+' — '+p.title} className={!p.images?.[imageIndex]?'creative-editorial-crop':''}><Artwork project={p} index={p.images?.[imageIndex]?imageIndex:0} previewOnly/><span>{t('Material detail')} / {String(i+2).padStart(2,'0')}</span></a>)}</div>
 </div><div className="creative-controls"><button aria-label={t('Previous image')} disabled={projects.length<2} onClick={previous}>←</button><a href={href} aria-live="polite">{p.title} ↗</a><button aria-label={t('Next image')} disabled={projects.length<2} onClick={next}>→</button></div>
 </div>;
}
