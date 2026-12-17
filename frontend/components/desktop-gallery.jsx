'use client';
import {useEffect,useState} from 'react';
import {motion,AnimatePresence} from 'framer-motion';
import {GalleryArtwork} from './creative/gallery-artwork';
import {usePreferences} from './preferences';
import {PROJECT_SPATIAL_AUTOPLAY_MS} from '@/lib/spatial-layout';
import {galleryIndex,distinctGalleryIndices} from '@/lib/gallery-navigation';

export function DesktopGallery({project,index,onNavigate,running,loader,intro=false}) {
    const {t}=usePreferences();
    const [held,setHeld]=useState(false);
    const count=project.images.length;

    useEffect(()=>{
        if(!running || held || count<2) return;
        const timer=setTimeout(()=>onNavigate(1),PROJECT_SPATIAL_AUTOPLAY_MS);
        return()=>clearTimeout(timer);
    },[index,running,held,count,onNavigate]);

    const visible=distinctGalleryIndices(
        [0,-1,1,-2,2].map(offset=>galleryIndex(index+offset,count)),
        project.images
    );

    return (
        <div
            className="project-spatial-stage"
            onPointerEnter={()=>setHeld(true)}
            onPointerLeave={()=>setHeld(false)}
            onFocusCapture={()=>setHeld(true)}
            onBlurCapture={e=>{
                if(!e.currentTarget.contains(e.relatedTarget))
                    setHeld(false);
            }}
        >
            <AnimatePresence initial={intro}>
                {visible.map(i=>{
                    let diff=i-index;
                    if(diff>Math.floor(count/2)) diff-=count;
                    if(diff< -Math.floor(count/2)) diff+=count;

                    const abs=Math.abs(diff);
                    const center=abs===0;
                    const scale=center?1:abs===1?.9:.8;
                    const x=center?0:Math.sign(diff)*(abs===1?65:120);

                    return (
                        <motion.div
                            key={i}
                            className={'project-spatial-card'+(center?' is-current':'')}
                            initial={intro?{
                                opacity:center?.96:.28,
                                x:`${x*.18}%`,
                                scale:center?.98:.84
                            }:running?{
                                opacity:0,
                                x:`${Math.sign(diff)*150}%`,
                                scale:.5
                            }:false}
                            animate={{
                                x:`${x}%`,
                                scale,
                                opacity:1,
                                filter:`brightness(${center?1:abs===1?.6:.3})`
                            }}
                            exit={{opacity:0,scale:.5}}
                            transition={intro?{duration:.32,delay:abs*.025,ease:[.2,.72,.25,1]}:running?{
                                type:'spring',
                                stiffness:300,
                                damping:30
                            }:{duration:0}}
                            style={{zIndex:10-abs}}
                        >
                            <GalleryArtwork
                                key={center?'primary':'preview'}
                                project={project}
                                index={i}
                                loader={loader}
                                preview={!center}
                            />
                            {!center&&(
                                <button
                                    type="button"
                                    className="project-spatial-select"
                                    aria-label={t(diff<0?'Previous image':'Next image')}
                                    onClick={()=>onNavigate(Math.sign(diff))}
                                />
                            )}
                        </motion.div>
                    );
                })}
            </AnimatePresence>
        </div>
    );
}