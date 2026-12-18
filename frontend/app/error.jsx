'use client';
import { useEffect, useRef } from 'react';
import { T } from '@/components/preferences';
export default function ErrorPage({reset}){
    const retried = useRef(false);
    useEffect(() => {
        if (retried.current) return;
        let cancelled = false;
        (async () => {
            try {
                const key = 'krm-error-retry';
                const last = Number(sessionStorage.getItem(key) || 0);
                if (Date.now() - last < 15000) return;
                sessionStorage.setItem(key, String(Date.now()));
                retried.current = true;
                for (let attempt = 0; attempt < 2 && !cancelled; attempt++) {
                    const response = await fetch('/api/health', { cache: 'no-store', signal: AbortSignal.timeout(30000) }).catch(() => null);
                    if (!cancelled && response?.ok) {
                        reset();
                        return;
                    }
                    if (attempt === 0 && !cancelled) await new Promise(resolve => setTimeout(resolve, 3000));
                }
            } catch {}
        })();
        return () => { cancelled = true; };
    }, [reset]);
    return <main className="section-wrap"><h1><T>Portfolio temporarily unavailable</T></h1><p><T>Please try again shortly. Your saved projects are safe.</T></p><button className="solid-button" onClick={reset}><T>Try again</T></button><p><a href="/"><T>Return home</T></a></p></main>;
}
