'use client';

import {useEffect,useState} from 'react';
import {usePreferences} from './preferences';

const messages={
    en:'With respect, remembrance and gratitude.',
    tr:'Saygı, özlem ve minnetle.',
    de:'In Erinnerung, mit Respekt und Dankbarkeit.',
    nb:'Med respekt, savn og takknemlighet.',
    es:'Con respeto, recuerdo y gratitud.',
    fr:'Avec respect, souvenir et gratitude.',
    it:'Con rispetto, memoria e gratitudine.',
    pt:'Com respeito, memória e gratidão.',
    nl:'Met respect, herinnering en dankbaarheid.',
    hr:'S poštovanjem, sjećanjem i zahvalnošću.',
    sv:'Med respekt, saknad och tacksamhet.',
    da:'Med respekt, savn og taknemmelighed.',
    pl:'Z szacunkiem, pamięcią i wdzięcznością.',
    ja:'敬意と追悼、そして感謝を込めて。',
    ko:'존경과 그리움, 감사의 마음을 담아.'
};

export default function SeasonalHomeHero({children}){
    const {locale}=usePreferences();
    const [remembrance,setRemembrance]=useState(false);

    useEffect(()=>{
        const root=document.documentElement;

        const update=()=>setRemembrance(
            root.dataset.krmSeason==='remembrance' &&
            ['light','dark'].includes(root.dataset.theme)
        );

        const observer=new MutationObserver(update);

        observer.observe(root,{
            attributes:true,
            attributeFilter:['data-krm-season','data-theme']
        });

        update();

        return ()=>observer.disconnect();
    },[]);

    if(!remembrance)return children;

    const date=new Intl.DateTimeFormat(locale||'en',{
        day:'numeric',
        month:'long',
        timeZone:'UTC'
    }).format(new Date('1938-11-10T00:00:00Z'));

    return (
        <section className="remembrance-hero">
            <div className="remembrance-heading">
                <p className="eyebrow">{date} / 09:05</p>

                <h1>
                    Mustafa Kemal
                    <br/>
                    <em>Atatürk.</em>
                </h1>

                <p className="remembrance-years">
                    1881 — 1938
                </p>

                <p className="remembrance-message">
                    {messages[locale]||messages.en}
                </p>
            </div>

            <figure className="remembrance-portrait">
                <img
                    src="/seasonal/ataturk.webp"
                    width={1400}
                    height={1889}
                    alt="Mustafa Kemal Atatürk — 1923"
                    fetchPriority="high"
                />
                <figcaption>
                    1923 ·
                    <a
                        href="https://commons.wikimedia.org/wiki/File:Mustafa_Kemal_Atat%C3%BCrk.png"
                        target="_blank"
                        rel="noopener noreferrer"
                    > Wikimedia Commons ↗</a>
                </figcaption>
            </figure>
        </section>
    );
}