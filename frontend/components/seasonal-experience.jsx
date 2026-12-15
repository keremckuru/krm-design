'use client';

import {useEffect,useState} from 'react';
import {usePathname} from 'next/navigation';
import {useMotionRunning} from './motion-preferences';
import {seasonalEdition,seasonalModes} from '@/lib/seasonal-edition';
import './seasonal-experience.css';

const animations={
    christmas:'',
    newyear:'krm-season-sparkles',
    easter:'krm-season-easter',
    children:'krm-season-confetti',
    valentine:'krm-season-hearts',
    halloween:'krm-season-bats',
    ireland:'krm-season-clover',
    midsommar:'krm-season-flowers',
    spring:'krm-season-petals',
    autumn:'krm-season-leaves'
};

export default function SeasonalExperience({
    mode='auto',
    configuration
}){
    const pathname=usePathname();
    const running=useMotionRunning();
    const [edition,setEdition]=useState('');

    const studioMode=configuration?.mode||'auto';
    const disabled=Array.isArray(configuration?.disabled)
        ?configuration.disabled:[];
    const disabledKey=JSON.stringify(disabled);
    const datesKey=JSON.stringify(configuration?.dates||{});
    const motion=configuration?.motion!==false;

    useEffect(()=>{
        const root=document.documentElement;

        const update=()=>{
            const hostname=window.location.hostname;

            const preview=
                /^frontend-[a-z0-9]+-krmdesign\.vercel\.app$/.test(hostname)
                ||hostname==='localhost';

            let effectiveMode=mode==='auto'
                ?studioMode:mode;

            if(preview&&mode!=='off'){
                const requested=new URLSearchParams(
                    window.location.search
                ).get('season');

                try{
                    if(requested==='auto'){
                        sessionStorage.removeItem('krm-season-preview');
                    }else if(seasonalModes.includes(requested)){
                        sessionStorage.setItem('krm-season-preview',requested);
                    }

                    const saved=sessionStorage.getItem('krm-season-preview');

                    if(seasonalModes.includes(saved)){
                        effectiveMode=saved;
                    }
                }catch{
                    if(seasonalModes.includes(requested)){
                        effectiveMode=requested;
                    }
                }
            }

            const next=pathname?.startsWith('/admin')
                ?''
                :seasonalEdition(
                    new Date(),
                    effectiveMode,
                    JSON.parse(disabledKey),JSON.parse(datesKey)
                );

            if(next)root.dataset.krmSeason=next;
            else delete root.dataset.krmSeason;

            setEdition(next);
        };

        update();

        const timer=setInterval(update,30000);

        document.addEventListener('visibilitychange',update);

        return()=>{
            clearInterval(timer);
            document.removeEventListener('visibilitychange',update);
            delete root.dataset.krmSeason;
        };
    },[pathname,mode,studioMode,disabledKey,datesKey]);

    if(
        !Object.hasOwn(animations,edition)||
        !running||
        !motion||
        pathname!=='/'
    )return null;

    return (
        <div
            className={'krm-season-snow '+animations[edition]}
            aria-hidden="true"
            data-motion-once
        >
            {Array.from({length:20},(_,i)=>(
                <span key={i} style={{
                    '--x':`${(i*37+11)%100}%`,
                    '--size':`${2+i%4}px`,
                    '--duration':`${12+i%9}s`,
                    '--delay':`${-(i*3.7)%18}s`,
                    '--drift':`${(i%5-2)*22}px`
                }}/>
            ))}
        </div>
    );
}