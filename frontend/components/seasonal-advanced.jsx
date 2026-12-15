'use client';

import {useState} from 'react';
import {locales} from '@/lib/locale-registry';
import {seasonalTickerMessage} from '@/lib/seasonal-copy';

export default function SeasonalAdvanced({
    edition,config,update
}){
    const [start,setStart]=useState('');
    const [end,setEnd]=useState('');
    const [locale,setLocale]=useState('en');

    const ranges=config.dates?.[edition]||[];
    const custom=config.ticker?.[edition]?.[locale]||'';

    const setRanges=next=>{
        const dates={...config.dates};

        if(next.length)dates[edition]=next;
        else delete dates[edition];

        update({dates});
    };

    const validRange=Boolean(
        start&&end&&start<=end&&
        start.slice(0,4)===end.slice(0,4)
    );

    const addRange=()=>{
        if(!validRange||ranges.length>=20)return;

        if(ranges.some(
            r=>r.start===start&&r.end===end
        ))return;

        setRanges(
            [...ranges,{start,end}].sort(
                (a,b)=>a.start.localeCompare(b.start)
            )
        );

        setStart('');
        setEnd('');
    };

    const changeTicker=value=>{
        const ticker={...config.ticker};
        const translations={...ticker[edition]};

        if(value.trim())translations[locale]=value;
        else delete translations[locale];

        if(Object.keys(translations).length){
            ticker[edition]=translations;
        }else{
            delete ticker[edition];
        }

        update({ticker});
    };

    return (
        <div className="seasonal-hero-editor">
            <small>COLLECTION SETTINGS</small>
            <h3>Custom calendar</h3>

            {ranges.map((range,i)=>(
                <div
                    className="seasonal-date-row"
                    key={range.start+'-'+range.end+'-'+i}
                >
                    <span>
                        {range.start} — {range.end}
                    </span>
                    <button
                        type="button"
                        onClick={()=>setRanges(
                            ranges.filter((_,j)=>j!==i)
                        )}
                    >Remove</button>
                </div>
            ))}

            {!ranges.length&&(
                <p className="admin-hint">
                    Using the built-in annual calendar.
                </p>
            )}

            <div className="seasonal-date-grid">
                <label>
                    Start date
                    <input
                        type="date"
                        value={start}
                        onChange={e=>setStart(e.target.value)}
                    />
                </label>

                <label>
                    End date
                    <input
                        type="date"
                        min={start||undefined}
                        value={end}
                        onChange={e=>setEnd(e.target.value)}
                    />
                </label>
            </div>

            <button
                type="button"
                disabled={!validRange||ranges.length>=20}
                onClick={addRange}
            >Add date range</button>

            <p className="admin-hint">
                Custom dates replace the built-in dates
                for the specified year only. Add separate
                ranges for periods spanning two years.
            </p>

            <button
                type="button"
                onClick={()=>setRanges([])}
            >Restore default dates</button>

            <hr/>

            <h3>Custom ticker message</h3>

            <label>
                Language
                <select
                    value={locale}
                    onChange={e=>setLocale(e.target.value)}
                >
                    {locales.map(([id,name])=>(
                        <option key={id} value={id}>
                            {name}
                        </option>
                    ))}
                </select>
            </label>

            <label>
                Message
                <input
                    value={custom}
                    maxLength={160}
                    onChange={e=>changeTicker(e.target.value)}
                    placeholder={seasonalTickerMessage(edition,locale)}
                />
            </label>

            <div className="seasonal-ticker-preview">
                {seasonalTickerMessage(
                    edition,locale,config.ticker||{}
                )} × KRM DESIGN
            </div>

            <button
                type="button"
                onClick={()=>changeTicker('')}
            >Restore default message</button>

            <p className="admin-hint">
                Empty messages use the default translation.
                Save settings to publish changes.
            </p>
        </div>
    );
}