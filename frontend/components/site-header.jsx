'use client';
import './project-inquiry.css';
import { PreferenceControls, T, usePreferences } from './preferences';
import Link from '@/components/site-link';
import Image from 'next/image';
import { MailPlus } from 'lucide-react';
import {MotionToggle} from './motion-preferences';
import { useState, useEffect, useCallback, useRef } from 'react';
const links = [['/', 'Home'], ['/projects', 'Portfolio'], ['/world', 'The Archive'], ['/about', 'About'], ['/info', 'Working together']];
export function SiteHeader({contactHref = '/contact'}) {
    const {t} = usePreferences();
    const drawer = useRef(null), trigger = useRef(null);
    const [open, setOpen] = useState(false);
    const close = useCallback(() => setOpen(false), []);
    useEffect(() => {
        if (!open) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const panel = drawer.current;
        const siblings = [];
        for (let node = panel; node && node !== document.body; node = node.parentElement) {
            siblings.push(...[...node.parentElement.children].filter(el => el !== node && !el.classList.contains('mobile-drawer-overlay')));
        }
        const previous = siblings.map(el => el.inert);
        siblings.forEach(el => { el.inert = true; });
        const focusables = () => [...panel.querySelectorAll('a[href],button,input,select,[tabindex="0"]')].filter(el => !el.disabled && el.getClientRects().length);
        focusables()[0]?.focus();
        // The existing language Select uses a Radix portal outside the panel.
        const inSelect = target => !!target?.closest?.('[data-slot="select-content"]');
        const contain = e => { if (!panel.contains(e.target) && !inSelect(e.target)) focusables()[0]?.focus(); };
        const trap = e => {
            if (e.key !== 'Tab' || inSelect(e.target)) return;
            const items = focusables(), first = items[0], last = items.at(-1);
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
        };
        document.addEventListener('focusin', contain);
        document.addEventListener('keydown', trap);
        const onKey = e => { if (e.key === 'Escape' && !e.defaultPrevented) setOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => { document.body.style.overflow = previousOverflow;
            document.removeEventListener('focusin', contain);
            document.removeEventListener('keydown', trap);
            siblings.forEach((el,i) => { el.inert = previous[i]; });
            trigger.current?.focus(); window.removeEventListener('keydown', onKey); };
    }, [open]);
    return <>
        <header className="site-header">
            <Link className="wordmark" href="/" aria-label={t("KRM Design home")}>
                <span className="seasonal-logo"><Image src="/krmIconLightMode.png" alt="" width={110} height={40} className="logo-img logo-light" priority />
                <Image src="/krmIconDarkMode.png" alt="" width={110} height={40} className="logo-img logo-dark" priority /></span>
            </Link>
            <nav aria-label={t("Main navigation")}>
                {links.slice(1, 4).map(([href, label]) => <Link key={href} href={href}><T>{label}</T></Link>)}
                <Link href="/info"><T>{"Info"}</T></Link>
            </nav>
            <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Link className="header-cta" href={contactHref}><T>{"Start a project ↗"}</T></Link>
                {contactHref !== '/contact' && <Link className="project-contact-compact" href={contactHref}
                    title={t('Start a project ↗')} aria-label={t('Start a project ↗')}>
                    <MailPlus size={19} strokeWidth={1.7} aria-hidden="true"/>
                </Link>}
                <PreferenceControls />
            </div>
            <button ref={trigger} aria-controls="mobile-menu" className="hamburger-btn" onClick={() => setOpen(v => !v)} aria-label={t("Toggle menu")} aria-expanded={open}>
                <span className={`hamburger-icon ${open ? 'is-open' : ''}`}>
                    <span /><span /><span />
                </span>
            </button>
        </header>
        {/* Fullscreen mobile drawer */}
        <div className={`mobile-drawer-overlay ${open ? 'is-open' : ''}`} onClick={close} />
        <aside ref={drawer} id="mobile-menu" role="dialog" aria-modal={open ? true : undefined} aria-label={t("Menu")} className={`mobile-drawer ${open ? 'is-open' : ''}`} aria-hidden={!open} inert={!open}>
            <div className="mobile-drawer-header">
                <span className="mobile-drawer-title"><T>{"Menu"}</T></span>
                <button className="mobile-drawer-close" onClick={close} aria-label={t("Close menu")}>✕</button>
            </div>
            <nav className="mobile-drawer-nav">
                {links.map(([href, label]) => <Link href={href} key={href} onClick={close}><T>{label}</T></Link>)}
                <Link href={contactHref} onClick={close} className="mobile-drawer-cta"><T>{"Start a project ↗"}</T></Link>
            </nav>
            <div className="mobile-drawer-prefs">
                <PreferenceControls />
                <MotionToggle/>
            </div>
        </aside>
        <nav className="mobile-quick-nav" aria-label={t("Quick navigation")}>
            <Link href="/projects"><T>{"Portfolio ↗"}</T></Link>
            <Link href="/world"><T>{"The Archive ◎"}</T></Link>
            <Link href={contactHref}><T>{"Contact ↗"}</T></Link>
        </nav>
    </>;
}
