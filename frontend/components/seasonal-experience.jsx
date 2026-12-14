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

            let effectiveMode=mode;

            if(preview && mode!=='off'){
                try {
                    if(requested==='auto')
                        sessionStorage.removeItem('krm-season-preview');
                    else if(['christmas','newyear','off'].includes(requested))
                        sessionStorage.setItem('krm-season-preview',requested);

                    const saved=sessionStorage.getItem('krm-season-preview');

                    if(['christmas','newyear','off'].includes(saved))
                        effectiveMode=saved;
                } catch {
                    if(['christmas','newyear','off'].includes(requested))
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

    if(!['christmas','newyear'].includes(edition)||!running||pathname!=='/')
        return null;

    return (
        <div className={'krm-season-snow'+(edition==='newyear'?' krm-season-sparkles':'')} aria-hidden="true" data-motion-once>
                        {edition==='christmas' && (
                <svg className="krm-santa-flight"
                    viewBox="0 0 300 85"
                    fill="currentColor"
                    aria-hidden="true">
                    <g stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round">
                        <path d="M8 41 Q22 59 62 52 L82 32 L70 34 L58 45 H23 L18 32 Z" stroke="none"/>
                        <path d="M5 59 Q3 66 19 66 H73 Q85 66 88 57 M25 52 L22 65 M62 51 L64 65"
                            fill="none" strokeWidth="2.5"/>
                        <circle cx="42" cy="27" r="7" stroke="none"/>
                        <path d="M35 21 Q33 7 48 13 L53 22 Z M37 33 Q27 41 39 46 H55 L50 35 Z" stroke="none"/>
                        <circle cx="53" cy="14" r="2.8"/>
                        <path d="M48 35 L64 29 L112 35 L168 29 L224 23"
                            fill="none" strokeWidth="1"/>
                        {[92,150,208].map((x,i)=>(
                            <g key={i} transform={`translate(${x} 17)`}>
                                <ellipse cx="20" cy="19" rx="17" ry="7" stroke="none"/>
                                <path d="M30 19 L34 2 L40 3 L39 21 Z" stroke="none"/>
                                <ellipse cx="41" cy="1" rx="9" ry="4.5"
                                    transform="rotate(15 41 1)" stroke="none"/>
                                <path d="M35 -2 L30 -10 L32 -17 M30 -10 L24 -13
                                    M39 -3 L41 -11 L46 -15 M41 -11 L38 -16
                                    M10 22 L3 34 L-7 29 M16 23 L9 39 L0 40
                                    M30 23 L38 34 L49 30 M34 21 L45 28 L54 24
                                    M5 16 L-3 11"
                                    fill="none" strokeWidth="2.5"/>
                            </g>
                        ))}
                    </g>
                </svg>
            )}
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