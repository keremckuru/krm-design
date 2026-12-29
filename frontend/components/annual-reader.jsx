'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Download,X,RotateCcw} from 'lucide-react';
import {chapters} from '../lib/annual.js';
import {draw} from '../lib/annual-art.js';
import './annual-reader.css';

function load(src){
  if(!src||!/^\/(api\/media|images)\//.test(src)&&!src.startsWith('/krmIcon'))return Promise.resolve(null);
  const img=new Image();
  img.src=src;
  return img.decode().then(()=>img).catch(()=>null);
}

export default function AnnualReader({report,close}){
  const pages=useMemo(()=>chapters(report),[report]);
  const [at,set]=useState(0),[ready,done]=useState(false),[warning,warn]=useState(''),[retry,again]=useState(0);
  const canvas=useRef(null),poster=useRef(null),start=useRef(null);
  const page=pages[at],last=at===pages.length-1;
  const step=n=>set(v=>(v+n+pages.length)%pages.length);
  useEffect(()=>{
    function key(e){
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.key==='Escape'&&close)close();
      if(e.key==='ArrowRight')step(1);
      if(e.key==='ArrowLeft')step(-1);
    }
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  },[pages.length,close]);
  useEffect(()=>{
    let active=true,frame;
    done(false);warn('');
    const dark=['cover','brands','timeline','close','pick'].includes(page.id);
    Promise.all([load(page.image?.image),load('/krmIcon'+(dark?'Dark':'Light')+'Mode.png'),
      page.id==='map'?fetch('/countries.json').then(r=>r.json()).then(d=>d.features):[],document.fonts.ready])
      .then(([photo,logo,features])=>{
        if(!active)return;
        const still=document.createElement('canvas');
        const paint=(target,t)=>draw(target,report,page,at,pages.length,photo,logo,features,t);
        paint(still,1);
        if(page.image&&!photo)warn('Artwork unavailable');
        const display=canvas.current;
        poster.current=still;
        const motion=matchMedia('(prefers-reduced-motion:no-preference)').matches&&document.documentElement.dataset.motionPaused!=='true';
        if(motion&&['colors','timeline'].includes(page.id)){
          const started=performance.now();
          const animate=now=>{
            const t=Math.min(1,(now-started)/1050);
            paint(display,1-(1-t)**3);
            if(t<1)frame=requestAnimationFrame(animate);
          };
          animate(started);
        }else display.getContext('2d').drawImage(still,0,0);
        done(true);
      }).catch(()=>{if(active)warn('Page unavailable');});
    return ()=>{active=false;poster.current=null;cancelAnimationFrame(frame);};
  },[at,report,page,pages.length,retry]);
  function download(){
    if(!poster.current)return;
    poster.current.toBlob(blob=>{
      if(!blob){warn('Export unavailable');return;}
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);
      a.download='KRM-'+report.year+'-'+String(at+1).padStart(2,'0')+'-'+page.id+'.png';
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    },'image/png');
  }
  const caption=page.items?.map(p=>Array.isArray(p)?p.join(' '):p.title||p.label+' '+p.n).join(', ')||page.image?.title;
  return <div className="annual-reader" lang="en" dir="ltr">
    <div className="ar-spine">
      <strong>ANNUAL<br/><i>{report.year}</i></strong>
      <nav aria-label="Annual chapters">
        {pages.map((p,i)=><button key={i} aria-current={i===at?'page':undefined} onClick={()=>set(i)}>
          <span>{String(i+1).padStart(2,'0')}</span>{p.rank?p.image.title:p.title}</button>)}
      </nav>
      <small>KRM DESIGN © {report.year}</small>
    </div>
    <div className="ar-board" onTouchStart={e=>{start.current=e.touches[0];}}
      onTouchEnd={e=>{const end=e.changedTouches[0],s=start.current;if(!s)return;
        const dx=end.clientX-s.clientX;
        const dy=end.clientY-s.clientY;
        if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy))step(dx<0?1:-1);
        else if(e.target===canvas.current&&Math.hypot(dx,dy)<8){
          const bounds=e.target.getBoundingClientRect();
          step(end.clientX-bounds.left<bounds.width*.35?-1:1);
        }
        start.current=null;}}>
      <div aria-hidden="true" className="ar-progress">{pages.map((_,i)=><i key={i} data-lit={i<=at}/>)}</div>
      <canvas key={at} ref={canvas} width={1080} height={1920} data-ready={ready} aria-label={page.title+' — '+caption} role="img"/>
      {!ready&&!warning&&<span role="status">Loading…</span>}
      {warning&&<button className="ar-retry" onClick={()=>again(i=>i+1)}>{warning} · Retry</button>}
    </div>
    <div className="ar-controls">
      {close?<button aria-label="Close preview" onClick={close}><X/></button>:<a href="/projects" aria-label="Portfolio"><X/></a>}
      <button onClick={()=>step(-1)} aria-label="Previous page"><ArrowLeft/></button>
      <span aria-live="polite">{at+1} / {pages.length}</span>
      <button onClick={()=>step(1)} aria-label={last?'Replay':'Next page'}>{last?<RotateCcw/>:<ArrowRight/>}</button>
      <button disabled={!ready||!!warning} onClick={download} aria-label="Download Story" title="1080 × 1920 PNG"><Download/></button>
    </div>
  </div>;
}
