'use client';
import { useAutonomousMotion } from './motion-preferences';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGalleryVisibility } from '@/lib/gallery-loading';
import { mediaImageUrl } from '@/lib/media';
import Link from 'next/link';
import { usePreferences, T } from './preferences';
import {useProjectInteraction} from './use-project-interaction';

export function HomeSlider({ projects }) {
    const interaction=useProjectInteraction();
    const { t } = usePreferences();
    const [index, setIndex] = useState(0);
    const {ref,active}=useGalleryVisibility('(min-width: 768px)');
    const running = useAutonomousMotion(ref);

    const nextSlide = () => setIndex((i) => (i + 1) % projects.length);
    const prevSlide = () => setIndex((i) => (i - 1 + projects.length) % projects.length);

    useEffect(() => {
        if (projects.length <= 1) return;
        if (!active || !running) return;
        if (typeof window !== 'undefined' && window.innerWidth < 768) return;
        const timer = setInterval(() => {
            if(!interaction.canAdvance())return;
            setIndex((i) => (i + 1) % projects.length);
        }, 4500);
        return () => clearInterval(timer);
    }, [projects.length,active,running]);

    if (projects.length === 0) return null;

    return (
        <div ref={ref} className="home-spatial-gallery" {...interaction.handlers}>
            <div className="home-gallery-stage">
            <AnimatePresence initial={false} custom={index}>
                {projects.map((p, i) => {
                    const len = projects.length;
                    let realDiff = (i - index) % len;
                    if (realDiff > Math.floor(len / 2)) realDiff -= len;
                    if (realDiff < -Math.floor(len / 2)) realDiff += len;

                    const abs = Math.abs(realDiff);
                    const isCenter = abs === 0;
                    if (!active || abs > 2) return null;

                    const scale = abs === 0 ? 1 : (abs === 1 ? 0.9 : 0.8);
                    const x = abs === 0 ? '0%' : (abs === 1 ? (realDiff > 0 ? '65%' : '-65%') : (realDiff > 0 ? '120%' : '-120%'));
                    const zIndex = 10 - abs;
                    const filter = abs === 0 ? 'brightness(1)' : (abs === 1 ? 'brightness(0.6)' : 'brightness(0.3)');

                    return (
                        <motion.div
                            key={p.slug}
                            custom={realDiff}
                            initial={{ opacity: 0, x: Math.sign(realDiff) * 150 + '%', scale: 0.5 }}
                            animate={{
                                opacity: abs > 2 ? 0 : 1,
                                x: x,
                                scale: scale,
                                zIndex: zIndex,
                                filter: filter
                            }}
                            exit={{ opacity: 0, scale: 0.5 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                            style={{
                                position: 'absolute',
                                height: 'calc(100% - 40px)',
                                display: 'flex',
                                pointerEvents: isCenter ? 'auto' : 'none',
                                zIndex: zIndex
                            }}
                        >
                            <Link href={'/projects/' + p.slug} style={{ display: 'block', height: '100%', width: 'auto' }}>
                                <img loading={isCenter ? "eager" : "lazy"} src={mediaImageUrl(p.images[0])}
                                    alt={p.title}
                                    fetchPriority={isCenter ? "high" : "auto"}
                                    style={{
                                        height: '100%',
                                        width: 'auto',
                                        maxWidth: '85vw',
                                        borderRadius: '12px',
                                        boxShadow: isCenter ? '0 40px 80px rgba(0,0,0,0.25)' : '0 15px 30px rgba(0,0,0,0.1)',
                                        cursor: isCenter ? 'pointer' : 'default',
                                        objectFit: 'cover'
                                    }}
                                />
                            </Link>
                        </motion.div>
                    );
                })}
            </AnimatePresence>

            {projects.length > 1 && <div className="home-gallery-arrows">
                <button type="button" onClick={prevSlide} aria-label={t('Previous project')}>←</button>
                <button type="button" onClick={nextSlide} aria-label={t('Next project')}>→</button>
            </div>}
            </div>
            {/* Caption occupies its own flow row, outside the animated image stage. */}
            <div className="home-gallery-caption">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={index}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                    >
                        <p className="eyebrow" style={{ marginBottom: '8px' }}>{projects[index].year} / <T>{projects[index].country}</T></p>
                        <h3 style={{ fontSize: '32px', margin: '0 0 10px 0', letterSpacing: '-0.03em' }}>{projects[index].title}</h3>
                        <Link href={'/projects/' + projects[index].slug} className="header-cta" style={{ display: 'inline-block' }}><T>{"Explore Project ↗"}</T></Link>
                    </motion.div>
                </AnimatePresence>
            </div>

        </div>
    );
}
