'use client';

import {useEffect,useState} from 'react';
import {usePathname} from 'next/navigation';
import {useMotionRunning} from './motion-preferences';
import {seasonalEdition} from '@/lib/seasonal-edition';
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

            const effectiveMode=mode!=='off' && preview
                && ['christmas','newyear','off'].includes(requested)
                ? requested : mode;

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

    if(edition!=='christmas'||!running||pathname!=='/')
        return null;

    return (
        <div className="krm-season-snow" aria-hidden="true" data-motion-once>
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