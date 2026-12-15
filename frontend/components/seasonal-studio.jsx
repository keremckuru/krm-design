'use client';
import {useAdminPreferences} from './admin-language';
import {useState} from 'react';
import {seasonalModes} from '@/lib/seasonal-edition';
import {editionMetadata,editionPalettes} from '@/lib/seasonal-admin-catalog';
import {mediaThumbnailUrl} from '@/lib/media';
import SeasonalAdvanced from './seasonal-advanced';
import SeasonalUpcoming from './seasonal-upcoming';
import './seasonal-studio.css';
const labels={valentine:'Love of the Game','eid-fitr':'Ramadan Eid',spring:'Spring Awakening',easter:'Easter',children:'Children’s Day','eid-adha':'Eid al-Adha',norway:'Syttende Mai',summer:'Mediterranean Summer',autumn:'Autumn Editorial',republic:'Republic Edition',halloween:'After Dark',remembrance:'Remembrance',christmas:'Nordic Christmas',newyear:'Midnight Celebration',ireland:'Emerald',oranje:'Oranje',football:'World Football Day',croatia:'Šahovnica',midsommar:'Midsommar',muertos:'Cempasúchil',anniversary:'KRM Anniversary'};
const ids=Object.keys(editionMetadata).filter(id=>seasonalModes.includes(id));
const defaults={mode:'auto',motion:true,disabled:[]};
function Swatches({id,mode}){const palette=editionPalettes[id][mode];return <span className="edition-swatches" aria-label={mode+' colors'}>{['paper','ink','acid'].map(key=><i key={key} title={key+': '+palette[key]} style={{background:palette[key]}}/>)}</span>}
export default function SeasonalStudio({settings,onChange,ready,disabled,projects=[],initialEdition='christmas'}){
 const {t,locale}=useAdminPreferences();
 const [edition,setEdition]=useState(initialEdition),[query,setQuery]=useState('');
 const config={...defaults,...settings.seasonal};const supported=Object.hasOwn(settings,'seasonal');
 const update=changes=>onChange(previous=>({...previous,seasonal:{...defaults,...previous.seasonal,...changes}}));
 const enabled=id=>!config.disabled.includes(id);
 const toggle=id=>update({disabled:enabled(id)?[...config.disabled,id]:config.disabled.filter(x=>x!==id)});
 const available=projects.filter(p=>p.published&&!p.deleted&&p.images?.[0]).slice().sort((a,b)=>a.title.localeCompare(b.title));
 const selected=available.find(p=>p.slug===config.heroes?.[edition]);
 const setHero=slug=>{const heroes={...config.heroes};if(slug)heroes[edition]=slug;else delete heroes[edition];update({heroes});};
 const filtered=ids.filter(id=>[...editionMetadata[id],...editionMetadata[id].map(v=>t(v)),labels[id]].join(' ').toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr')));
 return <section className="seasonal-studio studio-seasonal"><p>{t("Choose how your website celebrates special days. Changes go live only after saving.")}</p>{!supported&&ready&&<p role="status">{t("Seasonal settings are not available on this backend.")}</p>}<fieldset disabled={!ready||disabled||!supported}>
 <div className="edition-controls"><label>{t("Website theme")}<select value={config.mode==='auto'||config.mode==='off'?config.mode:'manual'} onChange={e=>update({mode:e.target.value==='manual'?edition:e.target.value})}><option value="auto">{t("Automatic · follow calendar")}</option><option value="off">{t("Original KRM design")}</option><option value="manual">{t("Show selected edition manually")}</option></select></label><label className="seasonal-check"><input type="checkbox" checked={config.motion} onChange={e=>update({motion:e.target.checked})}/>{t("Festive animations")}</label></div>
 {!['auto','off'].includes(config.mode)&&<p role="status">Live selection (after saving): <strong>{t(editionMetadata[config.mode]?.[0]||config.mode)}</strong></p>}
 <SeasonalUpcoming config={config} onChoose={setEdition} limit={4}/><div className="edition-list-head"><h2>{t("All editions")}</h2><span>{ids.filter(enabled).length}/{ids.length} enabled</span><input placeholder={t("Find a holiday…")} aria-label={t("Find a holiday")} value={query} onChange={e=>setQuery(e.target.value)}/></div>
 <div className="edition-grid">{filtered.map(id=>{const p=available.find(p=>p.slug===config.heroes?.[id]);return <article key={id} className={'edition-card'+(id===edition?' edition-selected':'')}><button type="button" className="edition-card-main" aria-pressed={id===edition} onClick={()=>setEdition(id)}><strong>{t(editionMetadata[id][0])}</strong><small>{labels[id]} · {t(editionMetadata[id][1])}</small><span className="edition-color-line"><span>{t("Light")}</span><Swatches id={id} mode="light"/><span>{t("Dark")}</span><Swatches id={id} mode="dark"/></span>{p&&<span className="edition-project"><img src={mediaThumbnailUrl(p.images[0])} alt="" width="26" height="32"/>{p.title}</span>}</button><label className="edition-toggle"><input type="checkbox" checked={enabled(id)} onChange={()=>toggle(id)}/>{t(enabled(id)?'Enabled':'Disabled')}</label></article>})}</div>
 <section className="edition-editor" aria-label="Selected edition settings"><h2>{t(editionMetadata[edition][0])}</h2><p>{labels[edition]} · {t(editionMetadata[edition][1])}</p><div className="edition-miniatures">{['light','dark'].map(mode=>{const p=editionPalettes[edition][mode];return <div key={mode} style={{background:p.paper,color:p.ink}}><small>{mode.toUpperCase()} · KRM DESIGN</small><strong>FOOTBALL,<br/><em>reframed.</em></strong><i style={{background:p.acid}}/></div>})}</div>
 <div className="edition-controls"><button type="button" onClick={()=>update({mode:edition})}>{t("Use this theme manually")}</button><a href={'/?ownerSeason='+encodeURIComponent(edition)} target="_blank" rel="noopener noreferrer">{locale==='tr'?'Sitede özel önizleme ↗':'Private website preview ↗'}</a></div><p className="admin-hint">{locale==='tr'?'Önizleme kayıtlı kapak ve mesajları kullanır. Yayındaki tema değişmez.':'Preview uses saved project and greeting settings. It does not change the live theme.'}</p><p className="admin-hint">{t("Manual mode overrides the automatic calendar. Switch back to Automatic when finished.")}</p>
 {edition==='remembrance'?<p>{t("The 10 November edition uses its dedicated Atatürk image.")}</p>:<><label>{t("Homepage featured project")}<select value={config.heroes?.[edition]||''} onChange={e=>setHero(e.target.value)}><option value="">{t("Keep usual homepage project")}</option>{config.heroes?.[edition]&&!selected&&<option value={config.heroes[edition]}>{t("Unavailable project")}</option>}{available.map(p=><option key={p.slug} value={p.slug}>{p.title} — {p.country}</option>)}</select></label>{selected&&<span className="edition-project"><img src={mediaThumbnailUrl(selected.images[0])} alt="" width="48" height="58"/>{selected.title}</span>}</>}
 <details className="studio-disclosure"><summary>{t("Dates & greeting messages")}</summary><SeasonalAdvanced key={edition} edition={edition} config={config} update={update}/></details></section>
 <details className="studio-disclosure"><summary>{t("More options")}</summary><button type="button" onClick={()=>update({disabled:[]})}>{t("Enable all editions")}</button><button type="button" onClick={()=>{if(window.confirm(t('Reset all custom seasonal dates, messages and selected projects?')))update({...defaults,heroes:{},dates:{},ticker:{}});}}>{t("Restore defaults")}</button></details>
 </fieldset></section>
}
