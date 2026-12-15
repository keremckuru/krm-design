'use client';

import {useEffect,useState} from 'react';
import {usePreferences} from './preferences';
import {seasonalTickerMessage} from '@/lib/seasonal-copy';

export default function SeasonalTicker({overrides={}}){
    const {locale,t}=usePreferences();
    const [edition,setEdition]=useState('');

    useEffect(()=>{
        const root=document.documentElement;

        const update=()=>setEdition(
            ['light','dark'].includes(root.dataset.theme)
                ? root.dataset.krmSeason||''
                : ''
        );

        const observer=new MutationObserver(update);

        observer.observe(root,{
            attributes:true,
            attributeFilter:['data-krm-season','data-theme']
        });

        update();
        return ()=>observer.disconnect();
    },[]);

    const message=seasonalTickerMessage(edition,locale,overrides);

    if(edition==='remembrance'){
        return (
            <div className="ticker ticker-remembrance">
                {message}
            </div>
        );
    }

    const items=[
        t('FOOTBALL'),
        t('FASHION'),
        t('CULTURE'),
        'KRM DESIGN',
        ...(message?[message]:[])
    ];

    return (
        <>
            {message&&<span className="sr-only">{message}</span>}
            <div className="ticker" aria-hidden="true">
                <div className="ticker-track">
                    {Array.from({length:8},(_,i)=>(
                        <div key={i} className="ticker-part">
                            {items.map((item,j)=>(
                                <span key={j}>{item}　×</span>
                            ))}
                        </div>
                    ))}
                </div>
            </div>
        </>
    );
}