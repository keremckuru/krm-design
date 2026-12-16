'use client';
import {motion,AnimatePresence} from 'framer-motion';
import {spatialCards,SPATIAL_SPRING} from '@/lib/spatial-layout';
import './spatial-stage.css';

// Artwork and navigation belong to the caller; placement belongs to one stage.
export function SpatialStage({index,count,keyForIndex,renderArtwork,renderCurrentAction,onNavigate,running=false,mobile=false,stageRef,gestureHandlers={},previousLabel,nextLabel,active=true}){
 const cards=spatialCards(index,count,{mobile,keyForIndex});
 return <div ref={stageRef} className="krm-spatial-stage" data-mobile={mobile?'true':'false'} {...gestureHandlers}>
  <AnimatePresence initial={false}>{active&&cards.map(card=><motion.div key={card.key} className="krm-spatial-card" data-current={card.center?'true':'false'} initial={running&&!mobile?{opacity:0,x:`${Math.sign(card.offset)*150}%`,scale:.5}:false} animate={card.pose} exit={running&&!mobile?{opacity:0,scale:.5}:{opacity:0}} transition={running?SPATIAL_SPRING:{duration:0}}>
   <div className="krm-spatial-artwork" aria-hidden={card.center?undefined:true}>{renderArtwork(card.index,card.center)}</div>
   {card.center?renderCurrentAction?.(card.index):<button type="button" className="krm-spatial-action" aria-label={card.offset<0?previousLabel:nextLabel} onClick={()=>onNavigate(Math.sign(card.offset))}/>}
  </motion.div>)}</AnimatePresence>
 </div>;
}
