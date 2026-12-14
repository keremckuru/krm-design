'use client';

import {useEffect,useState} from 'react';
import {usePathname} from 'next/navigation';
import {useMotionRunning} from './motion-preferences';
import {seasonalEdition,seasonalModes} from '@/lib/seasonal-edition';
import './seasonal-experience.css';

export default function SeasonalExperience({mode='auto'}) {
    const pathname=usePathname();
    const running=useMotionRunning();
    const [edition,setEdition]=useState('');

    useEffect(()=>{
        const root=document.documentElement;

        const update=()=>{
            const hostname=window.location.hostname;
            const preview=/^frontend-[a-z0-9]+-krmdesign\.vercel\.app$/.test(hostname)
                || hostname==='localhost';

            const requested=new URLSearchParams(location.search).get('season');

            let effectiveMode=mode;

            if(preview && mode!=='off'){
                try {
                    if(requested==='auto')
                        sessionStorage.removeItem('krm-season-preview');
                    else if(seasonalModes.includes(requested))
                        sessionStorage.setItem('krm-season-preview',requested);

                    const saved=sessionStorage.getItem('krm-season-preview');

                    if(seasonalModes.includes(saved))
                        effectiveMode=saved;
                } catch {
                    if(seasonalModes.includes(requested))
                        effectiveMode=requested;
                }
            }

            const next=pathname?.startsWith('/admin')
                ? '' : seasonalEdition(new Date(),effectiveMode);

            if(next) root.dataset.krmSeason=next;
            else delete root.dataset.krmSeason;

            setEdition(next);
        };

        update();
        const timer=setInterval(update,30000);
        document.addEventListener('visibilitychange',update);

        return ()=>{
            clearInterval(timer);
            document.removeEventListener('visibilitychange',update);
            delete root.dataset.krmSeason;
        };
    },[pathname,mode]);

    if(!['christmas','newyear','easter','children','valentine','halloween','ireland','midsommar'].includes(edition)||!running||pathname!=='/')
        return null;

    return (
        <div className={'krm-season-snow'+(edition==='newyear'?' krm-season-sparkles':edition==='easter'?' krm-season-easter':edition==='children'?' krm-season-confetti':edition==='valentine'?' krm-season-hearts':edition==='halloween'?' krm-season-bats':edition==='ireland'?' krm-season-clover':edition==='midsommar'?' krm-season-flowers':'')} aria-hidden="true" data-motion-once>
                        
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