'use client';
import { useEffect } from 'react';

// Covers both native and Next images, including cache hits and later src changes.
// No layout wrappers, requests or changes to responsive media authorization.
export function ImageLoadingStatus() {
    useEffect(() => {
        const update = image => {
            image.dataset.imageState = image.complete ? (image.naturalWidth ? 'loaded' : 'failed') : 'loading';
        };
        const scan = node => {
            if (!(node instanceof Element)) return;
            if (node.matches('img')) update(node);
            node.querySelectorAll('img').forEach(update);
        };
        const settle = event => { if (event.target instanceof HTMLImageElement) update(event.target); };
        document.addEventListener('load', settle, true);
        document.addEventListener('error', settle, true);
        scan(document.documentElement);
        const observer = new MutationObserver(records => records.forEach(record => {
            if (record.type === 'childList') record.addedNodes.forEach(scan);
            else if (record.target instanceof HTMLImageElement) update(record.target);
            else if (record.target instanceof HTMLSourceElement) scan(record.target.parentElement);
        }));
        observer.observe(document.body, {subtree:true, childList:true, attributes:true, attributeFilter:['src','srcset']});
        return () => { observer.disconnect(); document.removeEventListener('load',settle,true); document.removeEventListener('error',settle,true); };
    }, []);
    return null;
}
