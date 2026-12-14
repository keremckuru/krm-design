'use client';
import {useCallback, useEffect, useRef, useState} from 'react';
import {recoveryStore} from '../lib/draft-recovery';

export function useDraftRecovery(identity, slug, project, dirty) {
  const [candidate, setCandidate] = useState(null);
  const [status, setStatus] = useState('');
  const [keys, setKeys] = useState([]);
  const signedOut = useRef(false);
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
    if (!dirty || signedOut.current) return;
    access(store => {
      store.write(slug, project);
      setKeys(previous=>previous.includes(slug) ? previous : [...previous, slug]);
      setStatus('Editing changes saved on this browser.');
    });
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
    discard() { access(store => store.discard(slug)); setCandidate(null); setStatus(''); setKeys(previous=>previous.filter(key=>key!==slug)); },
    clear() {
      signedOut.current = true;
      access(store => store.clear());
    },
  };
}
