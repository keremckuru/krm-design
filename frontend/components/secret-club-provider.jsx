'use client';
import {createContext,useContext,useEffect,useRef,useState,useCallback} from 'react';
import {usePathname} from 'next/navigation';
import dynamic from 'next/dynamic';
import {clubExperiences,validDiscoveries} from '@/lib/secret-club';
import {ignorePlayKey} from '@/lib/play-keys';
import {useMotionPreferences} from './motion-preferences';
const loadEffects=()=>import('./secret-effects'),Effects=dynamic(loadEffects,{ssr:false}),Club=dynamic(()=>import('./secret-club'),{ssr:false}),Context=createContext(null);
export function useSecretClub(){return useContext(Context);}
export function SecretClubProvider({children}){
 const pathname=usePathname(),admin=pathname.startsWith('/admin'),{setPlayKeys}=useMotionPreferences(),[active,setActive]=useState(null),[club,setClub]=useState(null),[discoveries,setDiscoveries]=useState([]),[catalog,setCatalog]=useState(null),trigger=useRef(null),activationGeneration=useRef(0);
 const [appearance,setAppearance]=useState({fabric:false,color:false}),[effectsReady,setEffectsReady]=useState(false),[notice,setNotice]=useState('');
 useEffect(()=>{if((appearance.fabric||appearance.color)&&!effectsReady)loadEffects().then(()=>setEffectsReady(true)).catch(()=>setNotice('Experience unavailable. Try again.'));},[appearance.fabric,appearance.color,effectsReady]);
 useEffect(()=>{try{setDiscoveries(validDiscoveries(JSON.parse(localStorage.getItem('krm-club-discoveries')||'[]')));}catch{}},[]);
 const mark=useCallback(id=>setDiscoveries(previous=>{if(previous.includes(id))return previous;const next=validDiscoveries([...previous,id]);try{localStorage.setItem('krm-club-discoveries',JSON.stringify(next));}catch{}return next;}),[]);
 const close=useCallback(()=>{activationGeneration.current++;setNotice('');if(!active)return;setActive(null);const target=trigger.current?.isConnected?trigger.current:document.querySelector('.footer-preferences button:not(.motion-toggle)');target?.focus({preventScroll:true});},[active]);
 const activate=useCallback(async(id,source)=>{
  if(admin||!clubExperiences.some(([key])=>key===id))return;const generation=++activationGeneration.current;trigger.current=source||document.activeElement;setNotice('');
  if(id!=='space'){setNotice('Working…');try{await loadEffects();setEffectsReady(true);}catch{setNotice('Experience unavailable. Try again.');return;}if(generation!==activationGeneration.current)return;setNotice('');}
  if(id==='fabric'||id==='color'){setAppearance(previous=>({...previous,[id]:true}));setClub(null);return;}
  if(id==='space'&&pathname!=='/world'){location.assign('/world?club=space');return;}
  if(['ticket','retro'].includes(id)&&!catalog){try{const r=await fetch('/api/catalog',{cache:'no-store'});if(!r.ok)throw Error();const data=await r.json();if(!data.length){setNotice('No published projects yet.');return;}setCatalog(data.map(({slug,title,country,year,images})=>({slug,title,country,year,images:images.slice(0,1)})));}catch{setNotice('Could not load projects. Please refresh.');return;}}
  if(generation!==activationGeneration.current)return;setActive(id);setClub(null);
 },[admin,pathname,catalog]);
 useEffect(()=>{activationGeneration.current++;setNotice('');setActive(null);if(admin)setAppearance({fabric:false,color:false});else if(document.documentElement.dataset.theme==='pantone')setAppearance(previous=>({...previous,color:true}));setClub(null);setPlayKeys(false);if(!admin&&pathname==='/world'&&new URLSearchParams(location.search).get('club')==='space'){setActive('space');history.replaceState(null,'',pathname);}},[pathname,admin,setPlayKeys]);
 useEffect(()=>{if(admin)return;let sequence='';const key=e=>{if(e.key==='Escape'&&!e.isComposing){close();setAppearance({fabric:false,color:false});setPlayKeys(false);sequence='';return;}if(ignorePlayKey(e)){sequence='';return;}sequence=(sequence+(e.key.startsWith('Arrow')?e.key:e.key.toLowerCase())).slice(-60);for(const [id,,code]of clubExperiences){const match=id==='player'?'ArrowUpArrowUpArrowDownArrowDown':code;if(code!=='footer'&&sequence.endsWith(match)){activate(id);sequence='';break;}}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[activate,close,setPlayKeys,admin]);
 return <Context.Provider value={{active,activate,close,mark,discoveries,notice,isActive:id=>id==='fabric'||id==='color'?appearance[id]:active===id,closeAppearance:id=>setAppearance(previous=>({...previous,[id]:false})),openClub:source=>setClub(source||document.activeElement),reset:()=>{setDiscoveries([]);try{localStorage.removeItem('krm-club-discoveries');}catch{}}}}>{children}{!admin&&effectsReady&&['fabric','color'].filter(id=>appearance[id]).map(id=><Effects key={id} id={id} catalog={[]} onReady={()=>mark(id)} onClose={()=>setAppearance(previous=>({...previous,[id]:false}))}/>)}{!admin&&effectsReady&&active&&active!=='space'&&<Effects key={active} id={active} catalog={catalog||[]} onReady={()=>mark(active)} onClose={close}/>} {!admin&&club&&<Club trigger={club} onClose={()=>{activationGeneration.current++;setNotice('');setClub(null);}}/>}</Context.Provider>;
}
