'use client';
import {useEffect,useRef,useState} from 'react';
import {useMediaRecovery} from '../use-media-recovery';
import {mediaPlaceholderStyle} from '@/lib/media-placeholder';
import {mediaImageUrl,publicMediaThumbnailUrl,mediaThumbnailUrl,isUploadedImage} from '@/lib/media';
import {usePreferences} from '@/components/preferences';
import {paletteCandidates,validHex,readableInk} from '@/lib/creative';
export const thumbnail=src=>src?(isUploadedImage(src)?publicMediaThumbnailUrl(src):mediaImageUrl(src,640)):'';
export const delivered=src=>src?mediaImageUrl(src,1200):'';
const dimensions=new Map(),palettes=new Map();
const remember=(map,key,value)=>{if(map.size>=64)map.delete(map.keys().next().value);map.set(key,value);return value;};
export function useDimensions(src,metadata){
 const [shape,setShape]=useState(()=>metadata||dimensions.get(src)||{width:4,height:5});
 useEffect(()=>{if(!src||metadata)return;let active=true;const cached=dimensions.get(src);if(cached){setShape(cached);return;}const image=new Image();image.onload=()=>{const value=remember(dimensions,src,{width:image.naturalWidth||1,height:image.naturalHeight||1});if(active)setShape(value);};image.src=thumbnail(src);return()=>{active=false;image.onload=null;};},[src,metadata?.width,metadata?.height]);
 return metadata||shape;
}
export function Artwork({project,index=0,large=false,previewOnly=false,...props}){
 return <RecoveringArtwork key={project.images?.[index]} project={project} index={index} large={large} previewOnly={previewOnly} {...props}/>;
}
function RecoveringArtwork({project,index,large,previewOnly,...props}){
 const {t}=usePreferences(),src=project.images?.[index],{image:img,fallback,failed,onError}=useMediaRecovery(),shape=project.imageDimensions?.[src]||dimensions.get(src)||{width:4,height:5};
 if(!src||failed)return <div className={`creative-missing${props.className?' '+props.className:''}`} style={mediaPlaceholderStyle({...shape,style:{width:'100%',...props.style}})} role="img" aria-label={t('Image unavailable')}>{t('Image unavailable')}</div>;
 return <img {...props} ref={img} src={fallback||(large?delivered(src):thumbnail(src))} srcSet={fallback||previewOnly?undefined:`${thumbnail(src)} 600w, ${delivered(src)} 1200w`} sizes={props.sizes||(large?'100vw':'(max-width:700px) 90vw, 50vw')} alt={project.title} width={shape.width} height={shape.height} loading={props.loading||(large?'eager':'lazy')} decoding="async" draggable="false" onLoad={e=>{remember(dimensions,src,{width:e.currentTarget.naturalWidth,height:e.currentTarget.naturalHeight});props.onLoad?.(e);}} onError={e=>{onError(e);props.onError?.(e);}}/>;
}
export function Credit({project}){const {t}=usePreferences();return <div className="creative-credit"><span>{project.title}</span><span>{t(project.country||'')} / {project.year}</span></div>;}
export function Empty(){const {t}=usePreferences();return <p className="empty-state">{t('No projects match these filters.')}</p>;}
export function useStageKeys(ref,previous,next,enabled=true,{horizontalOnly=false,ignoreControls=false}={}){useEffect(()=>{if(!enabled)return;const el=ref.current,key=e=>{if(e.defaultPrevented||e.target.closest('input,select,textarea,[contenteditable="true"]')||(ignoreControls&&e.target.closest('button,a,[role="slider"],[role="combobox"]'))||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;if((horizontalOnly?['ArrowRight']:['ArrowRight','ArrowDown']).includes(e.key)){e.preventDefault();next();}if((horizontalOnly?['ArrowLeft']:['ArrowLeft','ArrowUp']).includes(e.key)){e.preventDefault();previous();}};el?.addEventListener('keydown',key);return()=>el?.removeEventListener('keydown',key);},[ref,previous,next,enabled,horizontalOnly,ignoreControls]);}
export async function extractPalette(src,admin=false){
 const key=(admin?'admin:':'public:')+src;if(!src)return [];if(palettes.has(key))return palettes.get(key);
 return new Promise(resolve=>{const image=new Image();let timer;const done=colors=>{clearTimeout(timer);image.onload=image.onerror=null;resolve(remember(palettes,key,colors));};timer=setTimeout(()=>done([]),2500);image.crossOrigin='anonymous';image.onload=()=>{try{const canvas=document.createElement('canvas');canvas.width=canvas.height=96;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,96,96);done(paletteCandidates(ctx.getImageData(0,0,96,96).data));}catch{done([]);}};image.onerror=()=>done([]);image.src=admin&&isUploadedImage(src)?mediaThumbnailUrl(src):thumbnail(src);});
}
export function resolvePalette(manual={},automatic=[]){const primary=validHex(manual?.primary||'')?manual.primary:automatic[0]||'#252923',secondary=validHex(manual?.secondary||'')?manual.secondary:automatic[1]||'#eeece5';return {primary,secondary,ink:readableInk(secondary),accentInk:readableInk(primary)};}
