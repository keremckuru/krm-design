'use client';
import {useEffect,useState} from 'react';
import {useAdminPreferences as usePreferences} from '@/components/admin-language';
import {extractPalette,resolvePalette} from './shared';
import {mediaThumbnailUrl} from '@/lib/media';
import {validHex} from '@/lib/creative';
export default function PaletteEditor({project,onChange,disabled}){
 const {t}=usePreferences(),[colors,setColors]=useState([]),palette=project.palette||{};
 useEffect(()=>{let active=true;extractPalette(project.images?.[0],true).then(value=>{if(active)setColors(value);});return()=>{active=false;};},[project.images?.[0]]);
 const preview=resolvePalette(palette,colors);
 const update=(key,value)=>onChange({...palette,[key]:value||null});
 return <section className="project-palette-editor wide" aria-label={t('Project palette')}><h3>{t('Project palette')}</h3><p>{t('Save project to keep colors')}</p>
 <p>{t('Primary frames the artwork; secondary fills the mat and portal.')}</p><div className="palette-art-preview" style={{background:preview.secondary,color:preview.ink,'--palette-primary':preview.primary}}>{project.images?.[0]&&<img src={mediaThumbnailUrl(project.images[0])} alt={project.title}/>}<span>{t('Next project')} / {t('Project palette')}</span></div><div className="palette-fields">{['primary','secondary'].map((key,i)=><label key={key}>{t(i?'Secondary color':'Primary color')}<div><input type="color" aria-label={t(i?'Secondary color':'Primary color')+' '+t('Palette suggestions')} value={validHex(palette[key]||'')?palette[key]:preview[key]} onChange={e=>update(key,e.target.value)} disabled={disabled}/><input type="text" aria-label={t(i?'Secondary color':'Primary color')+' HEX'} placeholder={t('Automatic')} value={palette[key]||''} pattern="#[0-9a-fA-F]{6}" maxLength={7} aria-invalid={!!palette[key]&&!validHex(palette[key])} onChange={e=>update(key,e.target.value)} onBlur={e=>{if(e.target.value&&!validHex(e.target.value))e.target.setCustomValidity(t('Use #RRGGBB.'));else e.target.setCustomValidity('');}} onInput={e=>e.currentTarget.setCustomValidity('')} disabled={disabled}/></div></label>)}</div>
 <div className="palette-suggestions" aria-label={t('Palette suggestions')}>{colors.map(color=><button type="button" disabled={disabled} key={color} style={{background:color,color:resolvePalette({secondary:color}).ink}} onClick={()=>update('primary',color)}>{color}</button>)}</div>
 <button type="button" disabled={disabled} onClick={()=>onChange(null)}>{t('Reset to automatic')}</button><div className="palette-contrast" style={{background:preview.secondary,color:preview.ink}}>{t('Contrast preview')} <span style={{background:preview.primary,color:preview.accentInk}}>{t('Primary color')}</span></div>
 {['primary','secondary'].some(key=>palette[key]&&!validHex(palette[key]))&&<p role="alert">{t('Use #RRGGBB.')}</p>}
 </section>;
}
