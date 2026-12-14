'use client';
import {useRef} from 'react';
// Synchronous refs close the interval/event race before React commits a render.
export function useProjectInteraction() {
 const state=useRef({hover:false,focus:false,pointer:false,until:0,down:null});
 const pauseFor=(ms=1600)=>{state.current.until=Date.now()+ms;};
 return {canAdvance:()=>{const s=state.current;return !s.hover&&!s.focus&&!s.pointer&&Date.now()>=s.until;},pauseFor,
  handlers:{
   onPointerEnter: e=>{if(e.pointerType!=='touch')state.current.hover=true;},
   onPointerLeave:()=>{state.current.hover=false;state.current.pointer=false;pauseFor();},
   onFocusCapture:()=>{state.current.focus=true;},
   onBlurCapture:e=>{if(!e.currentTarget.contains(e.relatedTarget)){state.current.focus=false;pauseFor();}},
   onPointerDownCapture:e=>{state.current.pointer=true;state.current.down={x:e.clientX,y:e.clientY,distance:0,href:e.target.closest('a[href]')?.getAttribute('href')};pauseFor();},
   onPointerMoveCapture:e=>{const d=state.current.down;if(state.current.pointer&&d)d.distance=Math.max(d.distance,Math.hypot(e.clientX-d.x,e.clientY-d.y));},
   onPointerUpCapture:()=>{state.current.pointer=false;pauseFor();},
   onPointerCancel:()=>{state.current.pointer=false;state.current.down=null;pauseFor();},
   onClickCapture:e=>{const d=state.current.down;state.current.down=null;if(e.detail===0||!d)return;if(d.distance>10){e.preventDefault();e.stopPropagation();return;}const link=e.target.closest('a[href]');if(d.href&&link&&link.getAttribute('href')!==d.href){e.preventDefault();location.assign(d.href);}},
  }};
}
