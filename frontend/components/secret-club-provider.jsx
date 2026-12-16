'use client';
import {createContext,useContext,useEffect,useRef,useState,useCallback} from 'react';
import {usePathname} from 'next/navigation';
import dynamic from 'next/dynamic';
import {clubExperiences,validDiscoveries} from '@/lib/secret-club';
import {ignorePlayKey} from '@/lib/play-keys';
import {useMotionPreferences} from './motion-preferences';
import {usePreferences} from './preferences';
const loadEffects=()=>import('./secret-effects'),Effects=dynamic(loadEffects,{ssr:false}),Club=dynamic(()=>import('./secret-club'),{ssr:false}),Context=createContext(null);
export function useSecretClub(){return useContext(Context);}
export function SecretClubProvider({children}){
 const pathname=usePathname(),admin=pathname.startsWith('/admin'),{playKeys}=useMotionPreferences(),[active,setActive]=useState(null),[club,setClub]=useState(null),[discoveries,setDiscoveries]=useState([]),[catalog,setCatalog]=useState(null),trigger=useRef(null),activationGeneration=useRef(0),appearanceOrder=useRef([]);
 const {theme,setColorTheme,toggleColorTheme}=usePreferences();
 const [fabric,setFabric]=useState(false),[effectsReady,setEffectsReady]=useState(false),[notice,setNotice]=useState('');
 const color=theme==='pantone';
 const appearance={fabric,color};
 useEffect(()=>{try{setDiscoveries(validDiscoveries(JSON.parse(localStorage.getItem('krm-club-discoveries')||'[]')));}catch{}},[]);
 const mark=useCallback(id=>setDiscoveries(previous=>{if(previous.includes(id))return previous;const next=validDiscoveries([...previous,id]);try{localStorage.setItem('krm-club-discoveries',JSON.stringify(next));}catch{}return next;}),[]);
 const closeAppearance=useCallback(id=>{if(id==='color')setColorTheme(false);else if(id==='fabric')setFabric(false);},[setColorTheme]);
 const toggleColor=useCallback(source=>{if(admin)return;activationGeneration.current++;trigger.current=source||document.activeElement;setNotice('');const next=toggleColorTheme();if(next==='pantone'){appearanceOrder.current=[...appearanceOrder.current.filter(key=>key!=='color'),'color'];mark('color');}setClub(null);},[admin,toggleColorTheme,mark]);
 const close=useCallback(()=>{activationGeneration.current++;setNotice('');if(!active)return;setActive(null);const target=trigger.current?.isConnected?trigger.current:document.querySelector('.footer-preferences button:not(.motion-toggle)');target?.focus({preventScroll:true});},[active]);
 const activate=useCallback(async(id,source)=>{
  if(admin||!clubExperiences.some(([key])=>key===id))return;const generation=++activationGeneration.current;trigger.current=source||document.activeElement;setNotice('');
  if(id==='color'){appearanceOrder.current=[...appearanceOrder.current.filter(key=>key!==id),id];setColorTheme(true);mark(id);setClub(null);return;}
  if(id!=='space'){setNotice('Working…');try{await loadEffects();setEffectsReady(true);}catch{setNotice('Experience unavailable. Try again.');return;}if(generation!==activationGeneration.current)return;setNotice('');}
  if(id==='fabric'){appearanceOrder.current=[...appearanceOrder.current.filter(key=>key!==id),id];setFabric(true);setClub(null);return;}
  if(id==='space'&&pathname!=='/world'){location.assign('/world?club=space');return;}
  if(['ticket','retro'].includes(id)&&!catalog){try{const r=await fetch('/api/catalog',{cache:'no-store'});if(!r.ok)throw Error();const data=await r.json();if(!data.length){setNotice('No published projects yet.');return;}setCatalog(data.map(({slug,title,country,year,images})=>({slug,title,country,year,images:images.slice(0,1)})));}catch{setNotice('Could not load projects. Please refresh.');return;}}
  if(generation!==activationGeneration.current)return;setActive(id);setClub(null);
 },[admin,pathname,catalog,setColorTheme,mark]);
 useEffect(()=>{activationGeneration.current++;setNotice('');setActive(null);if(admin)setFabric(false);setClub(null);if(!admin&&pathname==='/world'&&new URLSearchParams(location.search).get('club')==='space'){setActive('space');history.replaceState(history.state,'',pathname);}},[pathname,admin]);
 useEffect(()=>{if(admin)return;let sequence='';const key=e=>{if(e.key==='Escape'&&!e.isComposing){if(e.defaultPrevented||document.querySelector('dialog[open],[role=dialog][aria-modal=true]'))return;if(active)close();else if(appearance.fabric||appearance.color){const id=[...appearanceOrder.current].reverse().find(key=>appearance[key])||(appearance.color?'color':'fabric');closeAppearance(id);const target=trigger.current?.isConnected?trigger.current:document.querySelector('.footer-preferences button:not(.motion-toggle)');target?.focus({preventScroll:true});}sequence='';return;}if(!playKeys||ignorePlayKey(e)){sequence='';return;}sequence=(sequence+(e.key.startsWith('Arrow')?e.key:e.key.toLowerCase())).slice(-60);for(const [id,,code]of clubExperiences){const match=id==='player'?'ArrowUpArrowUpArrowDownArrowDown':code;if(code!=='footer'&&sequence.endsWith(match)){activate(id);sequence='';break;}}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[activate,close,closeAppearance,playKeys,admin,active,fabric,color]);
 return <Context.Provider value={{active,activate,close,mark,discoveries,notice,isActive:id=>id==='fabric'||id==='color'?appearance[id]:active===id,closeAppearance,toggleColor,openClub:source=>setClub(source||document.activeElement),reset:()=>{setDiscoveries([]);try{localStorage.removeItem('krm-club-discoveries');}catch{}}}}>{children}{!admin&&effectsReady&&fabric&&<Effects key="fabric" id="fabric" catalog={[]} onReady={()=>mark('fabric')} onClose={()=>closeAppearance('fabric')}/>}{!admin&&effectsReady&&active&&active!=='space'&&<Effects key={active} id={active} catalog={catalog||[]} onReady={()=>mark(active)} onClose={close}/>} {!admin&&club&&<Club trigger={club} onClose={()=>{activationGeneration.current++;setNotice('');setClub(null);}}/>}</Context.Provider>;
}
