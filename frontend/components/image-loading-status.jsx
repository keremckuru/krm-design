'use client';
import { useEffect } from 'react';

// Covers both native and Next images, including cache hits and later src changes.
// No layout wrappers, requests or changes to responsive media authorization.
export function ImageLoadingStatus() {
    useEffect(() => {
        const generations=new WeakMap();let active=true;
        const update = image => {
            if(!image.complete){generations.delete(image);image.dataset.imageState='loading';return;}
            if(!image.naturalWidth){generations.delete(image);image.dataset.imageState='failed';return;}
            const src=image.currentSrc||image.src,previous=generations.get(image);if(previous?.src===src)return;
            const token={src};generations.set(image,token);image.dataset.imageState='decoding';
            image.decode().then(()=>{if(active&&generations.get(image)===token)image.dataset.imageState='loaded';}).catch(()=>{if(active&&generations.get(image)===token)image.dataset.imageState='failed';});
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
        return () => { active=false;observer.disconnect(); document.removeEventListener('load',settle,true); document.removeEventListener('error',settle,true); };
    }, []);
    return null;
}
