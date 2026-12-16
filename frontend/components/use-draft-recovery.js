'use client';
import {useCallback, useEffect, useRef, useState} from 'react';
import {recoveryStore} from '../lib/draft-recovery';

export function useDraftRecovery(identity, slug, project, dirty) {
  const [candidate, setCandidate] = useState(null);
  const [status, setStatus] = useState('');
  const [keys, setKeys] = useState([]);
  const signedOut = useRef(false), discarded = useRef(null);
  const access = useCallback(action => {
    try { return action(recoveryStore(window.localStorage, identity)); }
    catch { setStatus('Local draft storage unavailable. Manual Save still works.'); }
  }, [identity]);
  useEffect(() => {
    setStatus('');
    access(store => {
      setKeys(store.keys());
      setCandidate(store.read(slug));
    });
  }, [slug, access]);
  const persist = useCallback(() => {
    if(!dirty)return true;
    if(signedOut.current)return false;
    if(discarded.current?.slug===slug&&discarded.current?.project===project)return true;
    return access(store => {
      store.write(slug, project);
      setKeys(previous=>previous.includes(slug) ? previous : [...previous, slug]);
      setStatus('Editing changes saved on this browser.');
      return true;
    })===true;
  }, [access, dirty, slug, project]);
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(persist, 700);
    window.addEventListener('pagehide', persist);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', persist);
    };
  }, [dirty, persist]);
  return {
    candidate, status, persist, keys,
    dismiss: () => setCandidate(null),
    discard({suppress=false}={}) {
      if(suppress)discarded.current={slug,project};
      const ok=access(store=>{store.discard(slug);return true;})===true;
      if(ok){setCandidate(null);setStatus('');setKeys(previous=>previous.filter(key=>key!==slug));}
      return ok;
    },
    clear() {
      signedOut.current = true;
      access(store => store.clear());
    },
  };
}
