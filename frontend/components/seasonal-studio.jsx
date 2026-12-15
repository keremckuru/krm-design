'use client';
import {useEffect,useState} from 'react';
import {seasonalModes} from '@/lib/seasonal-edition';
import {editionMetadata,editionPalettes} from '@/lib/seasonal-admin-catalog';
import {mediaThumbnailUrl} from '@/lib/media';
import SeasonalAdvanced from './seasonal-advanced';
import './seasonal-studio.css';
const labels={valentine:'Love of the Game','eid-fitr':'Ramadan Eid',spring:'Spring Awakening',easter:'Easter',children:'Children’s Day','eid-adha':'Eid al-Adha',norway:'Syttende Mai',summer:'Mediterranean Summer',autumn:'Autumn Editorial',republic:'Republic Edition',halloween:'After Dark',remembrance:'Remembrance',christmas:'Nordic Christmas',newyear:'Midnight Celebration',ireland:'Emerald',oranje:'Oranje',football:'World Football Day',croatia:'Šahovnica',midsommar:'Midsommar',muertos:'Cempasúchil',anniversary:'KRM Anniversary'};
const ids=Object.keys(editionMetadata).filter(id=>seasonalModes.includes(id));
const defaults={mode:'auto',motion:true,disabled:[]};
function Swatches({id,mode}){const palette=editionPalettes[id][mode];return <span className="edition-swatches" aria-label={mode+' colors'}>{['paper','ink','acid'].map(key=><i key={key} title={key+': '+palette[key]} style={{background:palette[key]}}/>)}</span>}
export default function SeasonalStudio({settings,onChange,ready,disabled,projects=[]}){
 const [edition,setEdition]=useState('christmas'),[preview,setPreview]=useState(false),[query,setQuery]=useState('');
 useEffect(()=>{setPreview(/^frontend-[a-z0-9]+-krmdesign\.vercel\.app$/.test(location.hostname)||location.hostname==='localhost');},[]);
 const config={...defaults,...settings.seasonal};const supported=Object.hasOwn(settings,'seasonal');
 const update=changes=>onChange(previous=>({...previous,seasonal:{...defaults,...previous.seasonal,...changes}}));
 const enabled=id=>!config.disabled.includes(id);
 const toggle=id=>update({disabled:enabled(id)?[...config.disabled,id]:config.disabled.filter(x=>x!==id)});
 const available=projects.filter(p=>p.published&&!p.deleted&&p.images?.[0]).slice().sort((a,b)=>a.title.localeCompare(b.title));
 const selected=available.find(p=>p.slug===config.heroes?.[edition]);
 const setHero=slug=>{const heroes={...config.heroes};if(slug)heroes[edition]=slug;else delete heroes[edition];update({heroes});};
 const filtered=ids.filter(id=>[...editionMetadata[id],labels[id]].join(' ').toLowerCase().includes(query.toLowerCase()));
 return <section className="seasonal-studio studio-seasonal"><p>Choose how your website celebrates special days. Changes go live only after saving.</p>{!supported&&ready&&<p role="status">Seasonal settings are not available on this backend.</p>}<fieldset disabled={!ready||disabled||!supported}>
 <div className="edition-controls"><label>Website theme<select value={config.mode==='auto'||config.mode==='off'?config.mode:'manual'} onChange={e=>update({mode:e.target.value==='manual'?edition:e.target.value})}><option value="auto">Automatic · follow calendar</option><option value="off">Original KRM design</option><option value="manual">Show selected edition manually</option></select></label><label className="seasonal-check"><input type="checkbox" checked={config.motion} onChange={e=>update({motion:e.target.checked})}/>Festive animations</label></div>
 {!['auto','off'].includes(config.mode)&&<p role="status">Live selection (after saving): <strong>{editionMetadata[config.mode]?.[0]||config.mode}</strong></p>}
 <div className="edition-list-head"><h2>All editions</h2><span>{ids.filter(enabled).length}/{ids.length} enabled</span><input placeholder="Find a holiday…" aria-label="Find a holiday" value={query} onChange={e=>setQuery(e.target.value)}/></div>
 <div className="edition-grid">{filtered.map(id=>{const p=available.find(p=>p.slug===config.heroes?.[id]);return <article key={id} className={'edition-card'+(id===edition?' edition-selected':'')}><button type="button" className="edition-card-main" aria-pressed={id===edition} onClick={()=>setEdition(id)}><strong>{editionMetadata[id][0]}</strong><small>{labels[id]} · {editionMetadata[id][1]}</small><span className="edition-color-line"><span>Light</span><Swatches id={id} mode="light"/><span>Dark</span><Swatches id={id} mode="dark"/></span>{p&&<span className="edition-project"><img src={mediaThumbnailUrl(p.images[0])} alt="" width="26" height="32"/>{p.title}</span>}</button><label className="edition-toggle"><input type="checkbox" checked={enabled(id)} onChange={()=>toggle(id)}/>{enabled(id)?'Enabled':'Disabled'}</label></article>})}</div>
 <section className="edition-editor" aria-label="Selected edition settings"><h2>{editionMetadata[edition][0]}</h2><p>{labels[edition]} · {editionMetadata[edition][1]}</p><div className="edition-miniatures">{['light','dark'].map(mode=>{const p=editionPalettes[edition][mode];return <div key={mode} style={{background:p.paper,color:p.ink}}><small>{mode.toUpperCase()} · KRM DESIGN</small><strong>FOOTBALL,<br/><em>reframed.</em></strong><i style={{background:p.acid}}/></div>})}</div>
 <div className="edition-controls"><button type="button" onClick={()=>update({mode:edition})}>Use this theme manually</button>{preview&&<a href={'/?season='+edition} target="_blank" rel="noopener noreferrer">Open full preview ↗</a>}</div><p className="admin-hint">Manual mode overrides the automatic calendar. Switch back to Automatic when finished.</p>
 {edition==='remembrance'?<p>The 10 November edition uses its dedicated Atatürk image.</p>:<><label>Homepage featured project<select value={config.heroes?.[edition]||''} onChange={e=>setHero(e.target.value)}><option value="">Keep usual homepage project</option>{config.heroes?.[edition]&&!selected&&<option value={config.heroes[edition]}>Unavailable project</option>}{available.map(p=><option key={p.slug} value={p.slug}>{p.title} — {p.country}</option>)}</select></label>{selected&&<span className="edition-project"><img src={mediaThumbnailUrl(selected.images[0])} alt="" width="48" height="58"/>{selected.title}</span>}</>}
 <details className="studio-disclosure"><summary>Dates & greeting messages</summary><SeasonalAdvanced key={edition} edition={edition} config={config} update={update}/></details></section>
 <details className="studio-disclosure"><summary>More options</summary><button type="button" onClick={()=>update({disabled:[]})}>Enable all editions</button><button type="button" onClick={()=>{if(window.confirm('Reset all custom seasonal dates, messages and selected projects?'))update({...defaults,heroes:{},dates:{},ticker:{}});}}>Restore defaults</button></details>
 </fieldset></section>
}
