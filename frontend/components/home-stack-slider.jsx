'use client';
import { useState } from 'react';
import { motion, useMotionValue, useTransform } from 'framer-motion';
import Image from '@/components/media-image';
import { useGalleryVisibility } from '@/lib/gallery-loading';
import Link from 'next/link';
import { T, usePreferences } from './preferences';

function StackCard({ card, index, total, isFront, isVisible, handleDragEnd, t }) {
    const x = useMotionValue(0);
    const rotate = useTransform(x, [-250, 250], [-10, 10]);

    return (
        <motion.div
            style={{
                position: 'absolute', width: '90%', maxWidth: '400px', height: '80%',
                transformOrigin: 'bottom center', zIndex: total - index,
                cursor: isFront ? 'grab' : 'default', borderRadius: '16px', overflow: 'hidden',
                boxShadow: isFront ? '0 20px 40px rgba(0,0,0,0.3)' : '0 10px 20px rgba(0,0,0,0.1)',
                background: 'rgba(0,0,0,0.03)',
                x: isFront ? x : 0,
                rotate: isFront ? rotate : 0,
            }}
            initial={false}
            animate={{
                scale: 1 - index * 0.05,
                y: index * 25,
                opacity: isVisible ? 1 - (index * 0.2) : 0,
                zIndex: total - index,
                x: 0,
                rotate: 0
            }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            drag={isFront ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            onDragEnd={isFront ? handleDragEnd : undefined}
            whileDrag={{ scale: 1.03, cursor: 'grabbing' }}
            whileTap={{ cursor: 'grabbing' }}
        >
            <Image src={card.images[0]} fill style={{ objectFit: 'contain' }} alt={card.title} loading={isFront ? "eager" : "lazy"} fetchPriority={isFront ? "high" : "auto"} sizes="(max-width: 600px) 100vw, 500px" />

            {isFront && total > 1 && (
                <div className="swipe-hint" style={{
                    position: 'absolute', top: '10px', left: '50%', transform: 'translateX(-50%)',
                    background: 'rgba(0,0,0,0.5)', color: 'white', padding: '6px 14px', borderRadius: '20px',
                    fontSize: '12px', pointerEvents: 'none', backdropFilter: 'blur(4px)'
                }}>
                    <span>{t('Swipe to view')}</span>
                </div>
            )}
        </motion.div>
    );
}

export function HomeStackSlider({ projects }) {
    const {ref,active}=useGalleryVisibility('(max-width: 767px)');
    const { t } = usePreferences();
    const [cards, setCards] = useState(projects.map((p, i) => ({ ...p, id: p.slug, originalIndex: i })));
    const step = direction => setCards(prev => direction > 0 ? [...prev.slice(1), prev[0]] : [prev.at(-1), ...prev.slice(0, -1)]);
    const handleDragEnd = (event, info) => { if (Math.abs(info.offset.x) > 60) step(1); };
    if (!projects.length) return null;
    return <div ref={ref} role="region" aria-label={t('Project gallery')} className="home-stack-gallery" onKeyDown={e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); }
    }}>
        <div className="home-stack-stage">
            {projects.length > 1 && <div className="stack-gallery-controls">
                <button type="button" aria-label={t('Previous project')} onClick={() => step(-1)}>←</button>
                <span aria-live="polite" aria-atomic="true">{cards[0].originalIndex + 1} / {projects.length}</span>
                <button type="button" aria-label={t('Next project')} onClick={() => step(1)}>→</button>
            </div>}
            {cards.slice(0,3).map((card, index) => active && <StackCard key={card.id} card={card} index={index} total={projects.length} isFront={index === 0} isVisible={index < 3} handleDragEnd={handleDragEnd} t={t} />)}
        </div>
        <div className="home-gallery-caption">
            <p className="eyebrow">{cards[0].year} / <T>{cards[0].country}</T></p>
            <h3>{cards[0].title}</h3>
            <Link href={'/projects/' + cards[0].slug} className="header-cta"><T>{'Explore Project ↗'}</T></Link>
        </div>
    </div>;
}
