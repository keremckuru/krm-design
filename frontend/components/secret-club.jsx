'use client';
import {useEffect,useRef} from 'react';
import {useSecretClub} from './secret-club-provider';
import {usePreferences} from './preferences';
import {useMotionPreferences} from './motion-preferences';
import {clubExperiences} from '@/lib/secret-club';
export default function SecretClub({trigger,onClose}){
 const {t}=usePreferences(),club=useSecretClub(),{playKeys,setPlayKeys}=useMotionPreferences(),ref=useRef(null);
 useEffect(()=>{const node=ref.current;node.showModal();return()=>{node.close();if(trigger?.isConnected)trigger.focus({preventScroll:true});};},[trigger]);
 return <dialog className="secret-club-dialog" ref={ref} onCancel={e=>{e.preventDefault();onClose();setPlayKeys(false);}} aria-label={t('Secret Club')}><header><div><p className="eyebrow">KRM DESIGN / {t('Secret Club')}</p><h2 aria-live="polite">{club.discoveries.length}<em> / 11</em></h2></div><button onClick={onClose} aria-label={t('Close')}>×</button></header>{club.notice&&<p role="status">{t(club.notice)}</p>}<div className="club-preferences"><button className="play-keys-control" aria-pressed={playKeys} onClick={()=>setPlayKeys(v=>!v)}>{t(playKeys?'Play keys on (Esc exits)':'Play keys off')}</button><button onClick={club.reset}>{t('Reset discoveries')}</button></div><div className="club-grid">{clubExperiences.map(([id,title,clue],index)=><article key={id} data-discovered={club.discoveries.includes(id)}><span className="eyebrow">{String(index+1).padStart(2,'0')} / {club.discoveries.includes(id)?t('Discovered'):t('Undiscovered')}</span><h3>{t(title)}</h3><p>{t('Clue')}: {clue==='footer'?t('Footer'):clue}</p><button aria-label={t(club.discoveries.includes(id)?'Replay':'Explore')+' — '+t(title)} onClick={e=>club.activate(id,e.currentTarget)}>{t(club.discoveries.includes(id)?'Replay':'Explore')}{id==='space'?' / '+t('World Index'):''} ↗</button></article>)}</div></dialog>;
}
