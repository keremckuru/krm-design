'use client';

import {useEffect,useState} from 'react';
import {seasonalModes} from '@/lib/seasonal-edition';
import SeasonalAdvanced from './seasonal-advanced';
import './seasonal-studio.css';

const labels={
    valentine:'Love of the Game',
    'eid-fitr':'Ramadan Eid',
    spring:'Spring Awakening',
    easter:'Easter',
    children:'April 23 — Children’s Day',
    'eid-adha':'Eid al-Adha',
    norway:'Syttende Mai',
    summer:'Mediterranean Summer',
    autumn:'Autumn Editorial',
    republic:'Republic Edition',
    halloween:'After Dark',
    remembrance:'Remembrance',
    christmas:'Nordic Christmas',
    newyear:'Midnight Celebration',
    ireland:'Emerald',
    oranje:'Oranje',
    football:'World Football Day',
    croatia:'Šahovnica',
    midsommar:'Midsommar',
    muertos:'Cempasúchil',
    anniversary:'KRM Anniversary'
};

const ids=seasonalModes.filter(id=>id!=='off');
const defaults={mode:'auto',motion:true,disabled:[]};

export default function SeasonalStudio({
    settings,onChange,ready,disabled,projects=[]
}){
    const [selectedEdition,setSelectedEdition]=useState('croatia');
    const [preview,setPreview]=useState(false);

    useEffect(()=>{
        setPreview(
            /^frontend-[a-z0-9]+-krmdesign\.vercel\.app$/.test(location.hostname)
            ||location.hostname==='localhost'
        );
    },[]);

    const availableProjects=projects
        .filter(p=>p.published&&!p.deleted&&p.images?.[0])
        .slice()
        .sort((a,b)=>a.title.localeCompare(b.title));

    const supported=Object.hasOwn(settings,'seasonal');
    const config={...defaults,...settings.seasonal};

    const update=changes=>{
        onChange(previous=>({
            ...previous,
            seasonal:{
                ...defaults,
                ...previous.seasonal,
                ...changes
            }
        }));
    };

    const toggle=id=>{
        update({
            disabled:config.disabled.includes(id)
                ?config.disabled.filter(x=>x!==id)
                :[...config.disabled,id]
        });
    };

    return (
        <section className="seasonal-studio">
            <header>
                <div>
                    <small>ANNUAL EDITIONS</small>
                    <h2>Seasonal Studio</h2>
                    <p>Manage cultural and seasonal experiences.</p>
                </div>
                <strong>{ids.length} collections</strong>
            </header>

            {!supported&&ready&&(
                <p role="status">
                    Seasonal settings require the updated backend.
                </p>
            )}

            {preview&&(
                <a
                    href={'/?season='+selectedEdition}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    Preview {labels[selectedEdition]||selectedEdition} ↗
                </a>
            )}
            <fieldset disabled={!ready||disabled||!supported}>
                <label>
                    Seasonal mode
                    <select
                        value={config.mode}
                        onChange={e=>update({mode:e.target.value})}
                    >
                        <option value="auto">Automatic calendar</option>
                        <option value="off">Disabled — original identity</option>

                        <optgroup label="Manual edition">
                            {ids.map(id=>(
                                <option key={id} value={id}>
                                    {labels[id]||id}
                                </option>
                            ))}
                        </optgroup>
                    </select>
                </label>

                <label className="seasonal-check">
                    <input
                        type="checkbox"
                        checked={config.motion}
                        onChange={e=>update({motion:e.target.checked})}
                    />
                    Enable decorative seasonal motion
                </label>


            <div className="seasonal-hero-editor">
                <small>ART DIRECTION</small>
                <h3>Seasonal homepage hero</h3>

                <label>
                    Collection
                    <select
                        value={selectedEdition}
                        onChange={e=>setSelectedEdition(e.target.value)}
                    >
                        {ids.map(id=>(
                            <option key={id} value={id}>
                                {labels[id]||id}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Featured project
                    <select
                        value={config.heroes?.[selectedEdition]||''}
                        onChange={e=>{
                            const heroes={...config.heroes};

                            if(e.target.value){
                                heroes[selectedEdition]=e.target.value;
                            }else{
                                delete heroes[selectedEdition];
                            }

                            update({heroes});
                        }}
                    >
                        <option value="">
                            Use normal homepage hero
                        </option>

                        {availableProjects.map(p=>(
                            <option key={p.slug} value={p.slug}>
                                {p.title} — {p.country}
                            </option>
                        ))}
                    </select>
                </label>

                <p className="admin-hint">
                    Seasonal heroes do not alter archive order
                    or the original homepage hero selection.
                </p>
            </div>

                <SeasonalAdvanced key={selectedEdition} edition={selectedEdition} config={config} update={update}/>
<div className="seasonal-studio-toolbar">
                    <strong>Automatic calendar collections</strong>
                    <span>{ids.length-config.disabled.length}/{ids.length}</span>
                    <button
                        type="button"
                        onClick={()=>update({disabled:[]})}
                    >Enable all</button>
                </div>

                <div className="seasonal-studio-grid">
                    {ids.map(id=>(
                        <label key={id} className="seasonal-check">
                            <input
                                type="checkbox"
                                checked={!config.disabled.includes(id)}
                                onChange={()=>toggle(id)}
                            />
                            {labels[id]||id}
                        </label>
                    ))}
                </div>

                <p className="admin-hint">
                    Automatic mode skips disabled collections.
                    Manual mode overrides the calendar.
                    Visitor motion preferences always take priority.
                </p>

                <button
                    type="button"
                    onClick={()=>update({...defaults,heroes:{},dates:{},ticker:{}})}
                >Reset seasonal defaults</button>

                <p className="admin-hint">
                    Use Save settings below to publish your changes.
                </p>
            </fieldset>
        </section>
    );
}