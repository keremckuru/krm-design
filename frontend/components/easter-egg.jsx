'use client';

import {useEffect,useState} from 'react';
import {usePreferences} from './preferences';
import {
    normalizeEggs,collectEgg,eggStorageKey
} from '@/lib/easter-hunt';

const copy={
 en:['Discover the Easter egg','Eggs discovered','Collection complete!'],
 tr:['Paskalya yumurtasını keşfet','Yumurta keşfedildi','Koleksiyon tamamlandı!'],
 de:['Entdecke das Osterei','Eier entdeckt','Sammlung komplett!'],
 nb:['Finn påskeegget','Egg funnet','Samlingen er komplett!'],
 es:['Descubre el huevo de Pascua','Huevos descubiertos','¡Colección completa!'],
 fr:['Découvre l’œuf de Pâques','Œufs découverts','Collection complète !'],
 it:['Scopri l’uovo di Pasqua','Uova scoperte','Collezione completa!'],
 pt:['Descobre o ovo de Páscoa','Ovos descobertos','Coleção completa!'],
 nl:['Ontdek het paasei','Eieren ontdekt','Collectie compleet!'],
 hr:['Pronađi uskrsno jaje','Pronađena jaja','Kolekcija je potpuna!'],
 sv:['Hitta påskägget','Ägg hittade','Samlingen är komplett!'],
 da:['Find påskeægget','Æg fundet','Samlingen er komplet!'],
 pl:['Odkryj pisankę','Odkryte pisanki','Kolekcja kompletna!'],
 ja:['イースターエッグを見つけよう','発見したエッグ','コレクション完成！'],
 ko:['부활절 달걀을 찾아보세요','발견한 달걀','컬렉션 완성!']
};

const colors={
    home:'#E8A3B9',
    portfolio:'#B5A6DD',
    about:'#A7C99B'
};

export default function EasterEgg({id}){
    const {locale}=usePreferences();
    const [active,setActive]=useState(false);
    const [found,setFound]=useState([]);

    const [discover,progress,complete]=copy[locale]||copy.en;

    useEffect(()=>{
        const root=document.documentElement;

        const update=()=>{
            const enabled=root.dataset.krmSeason==='easter'&&
                ['light','dark'].includes(root.dataset.theme);

            setActive(enabled);

            if(enabled){
                try{
                    setFound(normalizeEggs(
                        JSON.parse(localStorage.getItem(
                            eggStorageKey()
                        )||'[]')
                    ));
                }catch{}
            }
        };

        const observer=new MutationObserver(update);

        observer.observe(root,{
            attributes:true,
            attributeFilter:['data-krm-season','data-theme']
        });

        window.addEventListener('storage',update);
        update();

        return ()=>{
            observer.disconnect();
            window.removeEventListener('storage',update);
        };
    },[]);

    if(!active)return null;

    const collected=found.includes(id);

    const collect=()=>{
        let previous=found;

        try{
            previous=normalizeEggs([
                ...found,
                ...normalizeEggs(JSON.parse(
                    localStorage.getItem(eggStorageKey())||'[]'
                ))
            ]);
        }catch{}

        const next=collectEgg(previous,id);

        setFound(next);

        try{
            localStorage.setItem(
                eggStorageKey(),JSON.stringify(next)
            );
        }catch{}
    };

    return (
        <div className="krm-easter-hunt">
            <button
                type="button"
                className="krm-hidden-egg"
                aria-label={discover}
                aria-pressed={collected}
                title={discover}
                onClick={collect}
                style={{'--egg-color':colors[id]}}
            >
                <svg viewBox="0 0 40 50" aria-hidden="true">
                    <path
                        d="M20 3C10 3 3 22 3 33a17 15 0 0 0 34 0C37 22 30 3 20 3Z"
                        fill="var(--egg-color)"
                    />
                    <path
                        d="M9 20Q20 30 31 20M4 33Q20 44 36 33"
                        stroke="#FFF4E4"
                        strokeWidth="4"
                        fill="none"
                    />
                    {collected&&<path
                        d="M12 26l6 6 11-13"
                        stroke="#253323"
                        strokeWidth="3"
                        fill="none"
                    />}
                </svg>
            </button>

            {found.length>0&&(
                <span role="status">
                    {found.length===3
                        ?complete
                        :`${found.length}/3 · ${progress}`}
                </span>
            )}
        </div>
    );
}