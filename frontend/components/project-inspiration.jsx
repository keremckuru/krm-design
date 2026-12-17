'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {motion} from 'framer-motion';
import {usePreferences} from './preferences';
import {useMotionPreferences} from './motion-preferences';
import {useMediaRecovery} from './use-media-recovery';
import {mediaImageUrl} from '@/lib/media';
import {projectIdentity} from '@/lib/project-identity';
import {paletteRoleLabel} from '@/lib/palette-colours';
import './project-inspiration.css';

function InspirationImage({image,heading,title,expanded,imageId}) {
 const {running}=useMotionPreferences(),{t}=usePreferences(),{image:ref,fallback,failed,onError}=useMediaRecovery();
 if(failed)return <p className="inspiration-missing" role="img" aria-label={t('Image unavailable')}>{t('Image unavailable')}</p>;
 return <motion.img layout={running} layoutId={running?imageId:undefined} transition={{layout:{duration:running?.28:0,ease:[.2,.7,.3,1]}}} ref={ref} src={fallback||mediaImageUrl(image.src,1200)} srcSet={fallback?undefined:`${mediaImageUrl(image.src,640)} 600w, ${mediaImageUrl(image.src,1200)} 1200w`} sizes={expanded?"(min-width:768px) 45vw, 90vw":"48px"} alt={image.decorative?'':image.alt||heading||title} loading="lazy" decoding="async" onError={onError}/>;
}
export function ProjectPalette({palette}) {
 const {t}=usePreferences(),{colors}=projectIdentity(palette),[feedback,setFeedback]=useState(null),request=useRef(0);
 useEffect(()=>{if(!feedback)return;const timer=setTimeout(()=>setFeedback(null),3000);return()=>clearTimeout(timer);},[feedback]);
 useEffect(()=>()=>{request.current++;},[]);
 if(!colors.length)return null;
 async function copy(hex){const token=++request.current;try{await navigator.clipboard.writeText(hex);if(token===request.current)setFeedback('HEX copied.');}catch{if(token===request.current)setFeedback('Copy unavailable. Select the HEX value.');}}
 return <section className="project-color-notes" aria-label={t('Project palette')}><span className="eyebrow">{t('Project palette')}</span><div className="project-color-list" data-extended={colors.some(c=>c.role==='tertiary')?'true':undefined}>{colors.map(({role,hex})=><div className="project-color-item" data-role={role} data-extra={role!=='primary'&&role!=='secondary'?'true':undefined} key={role}><button type="button" onClick={()=>copy(hex)} aria-label={`${t(paletteRoleLabel(role))} — ${t('Copy HEX')} ${hex}`}><span className="project-color-chip" style={{background:hex}} aria-hidden="true"/><span>{t(paletteRoleLabel(role))}</span></button><code tabIndex={0}>{hex}</code></div>)}</div><span className="project-color-feedback" role="status">{feedback?t(feedback):''}</span></section>;
}
export function ProjectInspiration({entries,title,palette}) {
 const {t}=usePreferences(),{running}=useMotionPreferences(),[open,setOpen]=useState(null),id=useId(),identity=projectIdentity(palette),composition=useRef(null),[height,setHeight]=useState(null);
 useEffect(()=>{const el=composition.current;if(!el)return;const observer=new ResizeObserver(([entry])=>setHeight(entry.contentRect.height));observer.observe(el);return()=>observer.disconnect();},[]);
 const expandedSources=new Set((entries.find(entry=>entry.index===open)?.block.images||[]).map(image=>image.src));
 const style=identity.accent?{'--inspiration-accent':identity.accent,'--inspiration-accent-ink':identity.ink}:undefined;
 return <section className="project-inspiration" style={style} aria-labelledby={id+'-title'}><header className="inspiration-section-title"><h2 id={id+'-title'}>{t(entries.every(({block})=>!block.category||block.category==='Inspiration')?'Inspiration':'Additional content')}</h2></header><motion.div className="inspiration-flow" initial={false} animate={{height:height??"auto"}} transition={{duration:running?.28:0,ease:[.2,.7,.3,1]}}><motion.div ref={composition} layout={running?"position":false} className="inspiration-composition" data-count={entries.length}>
 {entries.map(({block,index})=>{const expanded=open===index,bodyId=id+'-'+index,images=block.images||[],heading=block.heading||t(block.category||'Inspiration');return <motion.article layout={running?"position":false} transition={{duration:.26,ease:[.2,.7,.3,1]}} className={'inspiration-entry'+(expanded?' is-open':'')} key={index}>
  <motion.button layout={running?"position":false} transition={{duration:.26}} className="inspiration-bubble-toggle" type="button" aria-expanded={expanded} aria-controls={bodyId} onClick={()=>setOpen(expanded?null:index)} aria-label={heading+' — '+t(expanded?'Collapse content':'Expand content')}><span className="inspiration-bubble-label">{block.heading&&<small>{t(block.category||'Inspiration')}</small>}<strong>{heading}</strong></span><span className="inspiration-indicator" aria-hidden="true">{expanded?'−':'+'}</span></motion.button>
  <div className="inspiration-photographs">{images.filter((image,i)=>images.findIndex(item=>item.src===image.src)===i).map((image,i)=><figure key={image.src} hidden={!expanded&&(i>0||expandedSources.has(image.src))}><InspirationImage image={image} heading={block.heading} title={title} expanded={expanded} imageId={id+index+image.src}/></figure>)}</div>
  <div id={bodyId} className="inspiration-copy" hidden={!expanded}><motion.div initial={false} animate={{opacity:expanded?1:0}} transition={{duration:running?.18:0}}>{block.description&&<p>{block.description}</p>}</motion.div></div>
 </motion.article>;})}
 </motion.div></motion.div></section>;
}
