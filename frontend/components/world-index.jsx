'use client';
import CountryPicker from './country-picker';
import {createGlobeFocus,sampleGlobeFocus} from '@/lib/globe-focus.mjs';
import { useAutonomousMotion } from './motion-preferences';
import {useSecretClub} from './secret-club-provider';
import { CountryFlag } from './country-flag';
import { T, usePreferences } from '@/components/preferences';
import { useEffect, useRef, useState, useMemo } from 'react';
import Link from '@/components/site-link';
import { countryIdentifier } from '@/lib/country-localization';
import {sortLabels} from '@/lib/portfolio-discovery';
import './portfolio-discovery.css';
import { publicMediaThumbnailUrl } from '@/lib/media';

const names = { 'Turkey': 'Türkiye' };
const geography = country => {
    const identifier=countryIdentifier(country);
    return identifier?.startsWith('gb-')?'gb':identifier||country;
};

export function WorldIndex({ projects }) {
    const { t, locale } = usePreferences();
    const club=useSecretClub(),spaceMode=club?.active==='space', [interactive,setInteractive]=useState(false),points=useRef(new Map()),pinch=useRef(null);
    useEffect(()=>{if(!interactive){points.current.clear();pinch.current=null;drag.current=null;return;}const escape=e=>{if(e.key==='Escape')setInteractive(false);};window.addEventListener('keydown',escape);return()=>window.removeEventListener('keydown',escape);},[interactive]);
    const [themeColors, setThemeColors] = useState({ paper: '#111311', ink: '#fdfce1', acid: '#e8ff00', line: 'rgba(255,255,255,0.1)', isLight: false });

    useEffect(() => {
        const checkTheme = () => {
            if(spaceMode){setThemeColors({paper:'#0d171b',ink:'#eceadf',acid:'#e8ff00',line:'#eceadf33',isLight:false});return;}
            const isLightState = document.documentElement.getAttribute('data-theme') === 'light';
            const computed = getComputedStyle(document.documentElement);
            const varValue = (name) => {
                const val = document.documentElement.style.getPropertyValue(name) || computed.getPropertyValue(name);
                return val ? val.trim() : '';
            };
            setThemeColors({
                isLight: isLightState,
                paper: varValue('--paper') || (isLightState ? '#f2f0ea' : '#111311'),
                ink: varValue('--ink') || (isLightState ? '#0c0f0d' : '#fdfce1'),
                acid: varValue('--acid') || '#e8ff00',
                line: varValue('--line') || (isLightState ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.1)')
            });
        };
        checkTheme();
        const observer = new MutationObserver(checkTheme);
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] });
        return () => observer.disconnect();
    }, [spaceMode]);

    const canvas = useRef(null);
    const [features, setFeatures] = useState([]);
    const [angle, setAngle] = useState(20);
    const [zoom, setZoom] = useState(1);
    const [latitude, setLatitude] = useState(20);
    const [selected, setSelected] = useState('');
    const [hover, setHover] = useState('');
    const [failed, setFailed] = useState(false);
    const [mode, setMode] = useState('globe');
    const running = useAutonomousMotion(canvas, mode === 'globe');
    const [search, setSearch] = useState('');

    const drag = useRef(null);
    useEffect(()=>{if(spaceMode&&features.length){setMode('globe');club.mark('space');canvas.current?.scrollIntoView({block:'center',behavior:'instant'});}},[spaceMode,features.length]);
    const paths = useRef([]);
    const geometry = useRef({});
    const isHovering = useRef(false);

    // Physics / Auto-rotate engine
    const physics = useRef({ vA: 0.1, vT: 0 }); // auto-rotate 0.1 deg/frame
    const stateRef = useRef({ angle: 20, latitude: 20 });
    // KRM_TASK07_GLOBE_FOCUS: explicit selection owns orientation until manual rotation.
    const focus=useRef(null), selectedHold=useRef(false);
    function orient(next){
        stateRef.current={angle:next.angle,latitude:next.latitude};
        setAngle(next.angle);setLatitude(next.latitude);
    }
    function cancelFocus(){focus.current=null;selectedHold.current=false;physics.current={vA:0,vT:0};}

    useEffect(() => {
        stateRef.current.angle = angle;
        stateRef.current.latitude = latitude;
    }, [angle, latitude]);

    useEffect(() => {
        if (!running || mode !== 'globe') {
            if(focus.current){orient(focus.current.to);focus.current=null;}
            return;
        }
        let frameId;
        const tick = now => {
            if(focus.current){
                const next=sampleGlobeFocus(focus.current,now);
                orient(next);
                if(next.done)focus.current=null;
            } else if (!drag.current && !selectedHold.current) {
                // Apply physics when not dragging
                const { vA, vT } = physics.current;

                // Keep spinning or auto-rotating
                let nextAngle = stateRef.current.angle - vA;
                let nextLat = stateRef.current.latitude + vT;

                // boundaries for lat
                if (nextLat > 65) { nextLat = 65; physics.current.vT *= -0.5; }
                if (nextLat < -65) { nextLat = -65; physics.current.vT *= -0.5; }

                // If hovered, slow down to 0, else target 0.1
                const targetVA = isHovering.current ? 0 : 0.1;

                if (vA > targetVA) physics.current.vA *= 0.96;
                else if (vA < targetVA) physics.current.vA = vA + (targetVA - vA) * 0.05; // slowly return to targetVA

                physics.current.vT *= 0.95; // decay latitude velocity

                if (Math.abs(nextAngle - stateRef.current.angle) > 0.01 || Math.abs(nextLat - stateRef.current.latitude) > 0.01) {
                    orient({angle:nextAngle,latitude:nextLat});
                }
            }
            frameId = requestAnimationFrame(tick);
        };
        frameId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frameId);
    }, [running, mode]);

    const countries = useMemo(() => sortLabels([...new Set(projects.map(p => p.country))],locale,t), [projects,locale]);
    useEffect(() => {
        fetch('/countries.json').then(r => {
            if (!r.ok) throw new Error('Map unavailable'); return r.json();
        }).then((d) => setFeatures(d.features)).catch(() => setFailed(true));
    }, []);

    useEffect(() => {
        const c = canvas.current; if (!c) return;
        const ctx = c.getContext('2d'); if (!ctx) return;
        const size = 800, r = 330 * zoom;
        ctx.clearRect(0, 0, size, size);

        const hexToRgba = (hex, alpha) => {
            if (!hex.startsWith('#')) return hex;
            let r = 0, g = 0, b = 0;
            if (hex.length === 4) { r = parseInt(hex[1] + hex[1], 16); g = parseInt(hex[2] + hex[2], 16); b = parseInt(hex[3] + hex[3], 16); }
            else if (hex.length >= 7) { r = parseInt(hex.substring(1, 3), 16); g = parseInt(hex.substring(3, 5), 16); b = parseInt(hex.substring(5, 7), 16); }
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        };

        const gr = ctx.createRadialGradient(400, 400, 0, 400, 400, r);
        gr.addColorStop(0, hexToRgba(themeColors.ink, 0.12));
        gr.addColorStop(1, hexToRgba(themeColors.ink, 0.02));
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(400, 400, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = hexToRgba(themeColors.ink, 0.15);
        ctx.stroke();
        const rebuild = geometry.current.angle !== angle || geometry.current.latitude !== latitude || geometry.current.zoom !== zoom || geometry.current.features !== features;

        if (rebuild) {
            paths.current = [];
            const project = ([lon, lat]) => {
                const a = (lon - angle) * Math.PI / 180, b = lat * Math.PI / 180, tilt = latitude * Math.PI / 180;
                const x = Math.cos(b) * Math.sin(a), y = Math.sin(b) * Math.cos(tilt) - Math.cos(b) * Math.cos(a) * Math.sin(tilt), z = Math.sin(b) * Math.sin(tilt) + Math.cos(b) * Math.cos(a) * Math.cos(tilt);
                return [400 + r * x, 400 - r * y, z];
            };
            for (const f of features) {
                const name = names[f.properties.name] || f.properties.name;
                const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
                const path = new Path2D();
                for (const poly of polys) {
                    for (const ring of poly) {
                        let pen = false;
                        for (const point of ring) {
                            const [x, y, z] = project(point);
                            if (z < 0) { pen = false; continue; }
                            if (!pen) { path.moveTo(x, y); pen = true; }
                            else path.lineTo(x, y);
                        }
                    }
                }
                paths.current.push({ path, name });
            }
            geometry.current = { angle, latitude, zoom, features };
        }
        for (const { path, name } of paths.current) {
            const fillEmpty = hexToRgba(themeColors.ink, 0.15);
            const fillHasProj = hexToRgba(themeColors.ink, 0.50);
            const fillHov = hexToRgba(themeColors.ink, 0.90);

            ctx.fillStyle = selected && geography(name) === geography(selected) ? themeColors.acid : name === hover ? fillHov : countries.some(country => geography(country) === geography(name)) ? fillHasProj : fillEmpty;
            ctx.strokeStyle = hexToRgba(themeColors.paper, 0.6);
            ctx.lineWidth = 0.5;
            ctx.fill(path);
            ctx.stroke(path);
        }
    }, [angle, latitude, zoom, features, selected, hover, countries, mode, themeColors]);


    function hit(e) {
        const c = canvas.current; const b = c.getBoundingClientRect(), ctx = c.getContext('2d');
        return [...paths.current].reverse().find(p => ctx.isPointInPath(p.path, (e.clientX - b.left) * 800 / b.width, (e.clientY - b.top) * 800 / b.height))?.name || '';
    }

    function choose(country) {
        setSelected(country);
        focus.current=null;selectedHold.current=true;physics.current={vA:0,vT:0};
        const feature = features.find(f => geography(names[f.properties.name] || f.properties.name) === geography(country));
        if (!feature) return;
        const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
        const ring = [...polygons].sort((a, b) => b[0].length - a[0].length)[0]?.[0]; if (!ring?.length) return;

        const longitude = Math.atan2(ring.reduce((sum, p) => sum + Math.sin(p[0] * Math.PI / 180), 0), ring.reduce((sum, p) => sum + Math.cos(p[0] * Math.PI / 180), 0)) * 180 / Math.PI;
        const target={angle:longitude,latitude:Math.max(-65,Math.min(65,ring.reduce((sum,p)=>sum+p[1],0)/ring.length))};
        const next=createGlobeFocus(stateRef.current,target,performance.now());
        if(running&&mode==='globe'&&!drag.current)focus.current=next;
        else orient(next.to);
    }

    return (
        <div data-space={spaceMode} className={`world-layout ${mode === 'list' ? 'list-only' : ''} ${spaceMode ? 'space-mode' : ''}`}>
            {spaceMode&&<button className="space-close" onClick={club.close}>{t('Close')} · Esc ×</button>}
            {spaceMode&&<div className="orbital-atmosphere" aria-hidden="true"><i/><i/></div>}
            {mode === 'globe' && (
                <div className="globe-wrap" onMouseEnter={() => isHovering.current = true} onMouseLeave={() => isHovering.current = false} style={{ background: spaceMode ? 'transparent' : '' }}>
                    <div className="eyebrow globe-caption" style={{ color: 'var(--ink)' }}>
                        {t(interactive?'Drag or pinch. Escape exits.':'Swipe sideways to rotate. Scroll vertically. Use controls to zoom.')}
                    </div>
                    {!features.length && !failed && (
                        <p className="globe-status" role="status"><T>{"Loading world map…"}</T></p>
                    )}
                    {failed ? (
                        <p><T>{"Map unavailable. Choose a country from the index."}</T></p>
                    ) : (
                        <canvas ref={canvas} width={800} height={800} tabIndex={0}
                            aria-label={t('Rotatable world map. Use country buttons for keyboard navigation.')}
                            data-interactive={interactive} style={{touchAction:interactive?'none':'pan-y pinch-zoom'}}
                            onPointerDown={e=>{points.current.set(e.pointerId,{x:e.clientX,y:e.clientY});if(e.pointerType!=='touch'||interactive)e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,moved:false,naturalTouch:e.pointerType==='touch'&&!interactive};if(points.current.size===2&&interactive){const [a,b]=[...points.current.values()];pinch.current={distance:Math.hypot(a.x-b.x,a.y-b.y),zoom};drag.current.moved=true;}}}
                            onPointerMove={e=>{if(!points.current.has(e.pointerId)){if(e.pointerType!=='touch')setHover(hit(e));return;}if(drag.current?.naturalTouch){const horizontal=Math.abs(e.clientX-drag.current.x),vertical=Math.abs(e.clientY-drag.current.y);if(vertical>8&&vertical>horizontal){points.current.clear();drag.current=null;return;}if(horizontal<6)return;}const previous=points.current.get(e.pointerId);points.current.set(e.pointerId,{x:e.clientX,y:e.clientY});if(points.current.size===2&&pinch.current){const [a,b]=[...points.current.values()];setZoom(Math.max(1,Math.min(2.5,pinch.current.zoom*Math.hypot(a.x-b.x,a.y-b.y)/pinch.current.distance)));if(drag.current)drag.current.moved=true;return;}const dx=e.clientX-previous.x,dy=e.clientY-previous.y;if(drag.current&&Math.hypot(e.clientX-drag.current.x,e.clientY-drag.current.y)>5)drag.current.moved=true;if(drag.current?.moved)cancelFocus();setAngle(a=>a-dx*.4/zoom);if(!drag.current?.naturalTouch)setLatitude(a=>Math.max(-65,Math.min(65,a+dy*.3/zoom)));physics.current={vA:0,vT:0};}}
                            onPointerUp={e=>{if(points.current.has(e.pointerId)&&drag.current&&!drag.current.moved){const name=hit(e),country=countries.find(country=>geography(country)===geography(name));if(country)choose(country);}points.current.delete(e.pointerId);pinch.current=null;drag.current=null;}}
                            onPointerCancel={()=>{points.current.clear();pinch.current=null;drag.current=null;}}
                            onLostPointerCapture={()=>{points.current.clear();pinch.current=null;drag.current=null;}}
                        />
                    )}
                    <p className="eyebrow" style={{ color: 'var(--ink)', textAlign: 'center' }}>{hover ? t(hover) : 'KRM DESIGN / THE ARCHIVE'}</p>
                    <div className="globe-arrows"><button aria-pressed={interactive} onClick={()=>{points.current.clear();drag.current=null;setInteractive(v=>!v);}}><span className="globe-desktop-control">{t(interactive?'Exit interaction':'Interact with globe')}</span><span className="globe-touch-control">{t(interactive?'Scroll normally':'Full globe gestures')}</span></button>
                        <button aria-label={t("Zoom out")} disabled={zoom <= 1} onClick={() => setZoom(Math.max(1, zoom - .25))}>−</button>
                        <output>{Math.round(zoom * 100)}%</output>
                        <button aria-label={t("Zoom in")} disabled={zoom >= 2.5} onClick={() => setZoom(Math.min(2.5, zoom + .25))}>+</button>
                        <button className="reset-globe" onClick={() => {
                            setZoom(1);
                            if (selected) choose(selected);
                            else {
                                cancelFocus();
                                orient({ angle: 20, latitude: 20 });
                            }
                        }}><T>{"Reset view"}</T></button>
                    </div>
                </div>
            )}
            <aside className="country-panel">
                <div className="explorer-toolbar">
                    <p className="eyebrow"><T>{"Country index /"}</T> {countries.length}</p>
                    <button onClick={() => setMode(mode === 'globe' ? 'list' : 'globe')}>{t(mode === 'globe' ? 'List view' : 'Globe view')}</button>
                </div>
                <input className="country-search" aria-label={t("Find a country")} placeholder={t("Find a country…")} value={search} onChange={e => setSearch(e.target.value)} />
                <CountryPicker countries={countries} selected={selected} choose={choose} search={search}/>
                {selected && <>
                    <h2>{t(selected)} {countryIdentifier(selected) && <CountryFlag key={selected} iso={countryIdentifier(selected)} />}</h2>
                    <p className="country-summary">{t('Published projects: {count}',{count:projects.filter(p=>p.country===selected).length})}</p>
                    {['National', 'Club'].map(k => (
                        <section key={k}>
                            <p className="eyebrow">{t(k === 'National' ? 'National team' : 'Club teams')}</p>
                            {sortLabels([...new Set(projects.filter(p => p.country === selected && p.kind === k).map(p => p.team))],locale).map(t => (
                                <Link className="team-preview" key={t} href={'/projects?team='+encodeURIComponent(t)+'&country='+encodeURIComponent(selected)+'&kind='+k}>
                                    <img alt="" loading="lazy" src={publicMediaThumbnailUrl(projects.find(p => p.team === t && p.country===selected && p.kind===k)?.images[0])} />
                                    <strong>{t}</strong><span>{projects.filter(p => p.team === t && p.country===selected && p.kind===k).length} ↗</span>
                                </Link>
                            ))}
                            {!projects.some(p => p.country === selected && p.kind === k) && <p className="muted"><T>{"No published projects yet."}</T></p>}
                        </section>
                    ))}
                </>}
            </aside>
        </div>
    );
}
