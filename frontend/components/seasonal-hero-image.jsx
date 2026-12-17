'use client';

import {useEffect,useState} from 'react';
import {T} from './preferences';
import Link from './site-link';
import Image from './media-image';

export default function SeasonalHeroImage({
    normalHero,
    seasonalHeroes={}
}){
    const [edition,setEdition]=useState('');

    useEffect(()=>{
        const root=document.documentElement;

        const update=()=>setEdition(
            ['light','dark'].includes(root.dataset.theme)
                ?root.dataset.krmSeason||''
                :''
        );

        const observer=new MutationObserver(update);

        observer.observe(root,{
            attributes:true,
            attributeFilter:['data-krm-season','data-theme']
        });

        update();
        return ()=>observer.disconnect();
    },[]);

    const hero=seasonalHeroes[edition]||normalHero;

    if(!hero?.cover)return null;

    return (
        <Link
            className="hero-image"
            data-project-cover={hero.slug}
            href={'/projects/'+hero.slug}
        >
            <Image
                src={hero.cover}
                alt={hero.title}
                fill
                style={{
                    objectFit:'cover',
                    objectPosition:'top center'
                }}
                priority
                sizes="100vw"
            />

            <div>
                <span className="eyebrow">
                    <T>{"Selected project /"}</T> {hero.year}
                </span>
                <h2>{hero.title} ↗</h2>
            </div>
        </Link>
    );
}