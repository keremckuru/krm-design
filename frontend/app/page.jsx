import ProjectTransition from '@/components/creative/project-transition';
import EasterEgg from '@/components/easter-egg';
import SeasonalHomeHero from '@/components/seasonal-home-hero';
import SeasonalHeroImage from '@/components/seasonal-hero-image';
import {siteSettings} from '@/lib/store';
import SeasonalTicker from '@/components/seasonal-ticker';
import { pageMetadata } from '@/lib/page-metadata';
export const generateMetadata = () => pageMetadata('/',"Home","Football, Reframed.");
import { T } from '@/components/preferences';
import Link from '@/components/site-link';
import Image from '@/components/media-image';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { HomeGallery } from '@/components/creative/home-gallery';
import HomeExhibition from '@/components/creative/home-exhibition';
import EditorialMotion from '@/components/creative/editorial-motion';
import {resolveExhibition} from '@/lib/exhibition';

import { LazyWorld } from '@/components/lazy-world';
import { catalog, homepageHero, sliceForClient } from '@/lib/store';
export const revalidate = 3600;
export default async function Home() { const [projects, selection, settings] = await Promise.all([catalog(), homepageHero(), siteSettings().catch(()=>({}))]); const hero = projects.find(p => p.slug === selection.project?.slug); const compactHero=p=>p?.images?.[0]?{
    slug:p.slug,
    title:p.title,
    year:p.year,
    cover:p.images[0]
}:null;

const seasonalHeroes=Object.fromEntries(
    Object.entries(settings.seasonal?.heroes||{})
        .map(([id,slug])=>[
            id,
            compactHero(projects.find(p=>p.slug===slug))
        ])
        .filter(([,project])=>Boolean(project))
);

const sliced = sliceForClient(projects); const exhibition=resolveExhibition(settings.exhibition,sliced); return <main data-editorial-home><ProjectTransition/><EditorialMotion/><SiteHeader /><SeasonalHomeHero><section className="home-hero" data-editorial-hero><div className="hero-heading"><p className="eyebrow"><T>{"Independent design practice / Edirne — Worldwide"}</T></p><h1><T>{"FOOTBALL,"}</T><br /><em><T>{"reframed."}</T></em></h1><div className="hero-bottom"><p><T>{"Kit design. Art direction."}</T><br /><T>{"A different way to see the game."}</T></p><Link href="/projects"><T>{"Explore the archive ↗"}</T></Link></div></div><SeasonalHeroImage normalHero={compactHero(hero)} seasonalHeroes={seasonalHeroes}/></section></SeasonalHomeHero><SeasonalTicker overrides={settings.seasonal?.ticker||{}} /><section className="section-wrap" data-editorial-reveal><div className="section-heading"><div><p className="eyebrow"><T>{"01 / The archive"}</T></p><h2 className="section-title"><T>{"Latest work"}</T><span className="project-count">({projects.filter(p => p.homepage !== false).slice(0, 6).length})</span></h2></div><Link href="/projects"><T>{"All projects ↗"}</T></Link></div><HomeGallery projects={projects.filter(p => p.homepage !== false).slice(0,6).map(({description,contentBlocks,instagramUrl,imageDimensions,...p})=>({...p,images:p.images?.slice(0,3)||[],...(imageDimensions?{imageDimensions:Object.fromEntries((p.images?.slice(0,3)||[]).filter(src=>imageDimensions[src]).map(src=>[src,imageDimensions[src]]))}:{})}))}/><HomeExhibition exhibition={exhibition}/></section><section className="home-world" id="world-index" data-editorial-reveal><div className="section-heading"><div><p className="eyebrow"><T>{"02 / Explore the archive"}</T></p><h2><T>{"World"}</T> <em><T>{"Index."}</T></em></h2></div><Link href="/world"><T>{"Open full explorer ↗"}</T></Link></div><LazyWorld projects={sliced} /></section><section className="practice-strip" data-editorial-reveal><p className="eyebrow"><T>{"From concept to production"}</T></p><h2><T>{"Designed to be worn."}</T></h2><p><T>{"Selected designs produced for Adana Demirspor, FK Skopje 1911, Vaultify and Foxglove."}</T></p><Link href="/about"><T>{"About the practice ↗"}</T></Link><EasterEgg id="home"/></section><section className="closing" data-editorial-reveal><p><T>{"A club, a brand, a new perspective."}</T></p><Link href="/contact"><T>{"Let's make"}</T><br /><T>{"something matter."}</T> <span className="arrow-icon">↗</span></Link></section><SiteFooter /></main>; }
