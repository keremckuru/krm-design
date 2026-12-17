'use client';
import { useRef, useState } from 'react';
import { usePreferences } from './preferences';
import Image from '@/components/media-image';
import {galleryIndex} from '@/lib/gallery-navigation';
import {beginCompactSwipe,trackCompactSwipe,finishCompactSwipe} from '@/lib/mobile-gallery-touch';
export function Gallery({ images, imageDimensions={}, title, compact = false, href = null }) {
    const { t, locale } = usePreferences();
    const [slide, setSlide] = useState(0);
    const gesture = useRef(null), suppressUntil = useRef(0);
    const count = images.length, index = galleryIndex(slide, count);
    const next = n => { if (count > 1) setSlide(s => galleryIndex(s + n, count)); };
    if (!count) return null;
    return <div className={'gallery ' + (compact ? 'compact' : '')}>
        <a href={href || '#'} data-project-cover={index===0&&/^\/projects\/[a-z0-9-]+$/.test(href||'')?href.slice(10):undefined} className="gallery-open" aria-label={t('View project') + ' — ' + title}
            onTouchStart={e => {
                if (e.touches.length !== 1) { gesture.current = null; suppressUntil.current = performance.now() + 500; return; }
                suppressUntil.current = 0;
                gesture.current = beginCompactSwipe(e.touches[0], performance.now());
            }}
            onTouchMove={e => {
                if (e.touches.length !== 1) { gesture.current = null; suppressUntil.current = performance.now() + 500; return; }
                gesture.current = trackCompactSwipe(gesture.current, e.touches[0]);
            }}
            onTouchEnd={e => {
                const active = gesture.current; gesture.current = null;
                const touch = Array.from(e.changedTouches).find(point => point.identifier === active?.id);
                const result = finishCompactSwipe(active, touch, performance.now(), e.currentTarget.clientWidth);
                if (!active || !touch || result.suppress) suppressUntil.current = performance.now() + 500;
                if (result.direction) next(result.direction);
            }}
            onTouchCancel={() => { gesture.current = null; suppressUntil.current = performance.now() + 500; }}
            onClick={e => {
                if (!href || (e.detail !== 0 && performance.now() < suppressUntil.current)) e.preventDefault();
            }}>
            <Image thumbnailOnly={compact} src={images[index]} width={imageDimensions[images[index]]?.width||4} height={imageDimensions[images[index]]?.height||5} style={{ width: '100%', height: compact?'100%':'auto', aspectRatio: compact?'4 / 5':imageDimensions[images[index]]?undefined:'4 / 5', objectFit: 'contain' }} sizes={compact ? '(max-width:640px) 50vw, 33vw' : '100vw'} alt={title + ' — ' + (index + 1)} priority={!compact} />
            {href && <span className="expand-hint" aria-hidden="true">↗</span>}
        </a>

        {count > 1 && (
            <div className="gallery-controls">
                <button type="button" aria-label={t('Previous image')} onClick={() => next(-1)}>←</button>
                <span aria-live="polite" aria-atomic="true">{(index + 1).toLocaleString(locale)} / {count.toLocaleString(locale)}</span>
                <button type="button" aria-label={t('Next image')} onClick={() => next(1)}>→</button>
            </div>
        )}
    </div>;
}
