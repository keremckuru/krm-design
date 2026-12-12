'use client';
import {useEffect,useRef,useState} from 'react';
import {publicMediaRecoveryUrl} from '../lib/media.js';

// One delayed proxy attempt, never a retained blob or an authorization cache.
export function useMediaRecovery() {
  const image=useRef(null),timer=useRef(null),attempted=useRef(false);
  const [fallback,setFallback]=useState(''),[failed,setFailed]=useState(false);
  const recover=node=>{
    if(timer.current || failed)return;
    const url=publicMediaRecoveryUrl(node?.currentSrc || node?.src);
    if(attempted.current || !url){setFailed(true);return;}
    attempted.current=true;
    timer.current=setTimeout(()=>{timer.current=null;setFallback(url);},600+Math.floor(Math.random()*600));
  };
  useEffect(()=>{
    const node=image.current;
    if(node?.complete && !node.naturalWidth)recover(node);
    return()=>{if(timer.current){clearTimeout(timer.current);timer.current=null;attempted.current=false;}};
  },[]);
  return {image,fallback,failed,onError:event=>recover(event.currentTarget)};
}
