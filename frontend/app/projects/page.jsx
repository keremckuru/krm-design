import {PortfolioCollectionNav} from '@/components/portfolio-collections';
import ProjectTransition from '@/components/creative/project-transition';
import EasterEgg from '@/components/easter-egg';
import PublicArchiveStats from '@/components/public-archive-stats';
import { pageMetadata } from '@/lib/page-metadata';
export const generateMetadata = () => pageMetadata('/projects',"Portfolio","The independent football archive");
import { T } from '@/components/preferences';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { Archive } from '@/components/archive';
import { catalog, sliceForDiscovery } from '@/lib/store';
export default async function Projects({ searchParams }) {
    const initialParams = await searchParams; let p; try {
        p = sliceForDiscovery(await catalog());
    }
    catch {
        return <main><SiteHeader /><section className="section-wrap"><h1><T>{"Archive temporarily unavailable"}</T></h1><p><T>{"Please refresh in a moment."}</T></p></section><SiteFooter /></main>;
    } return <main><ProjectTransition/><SiteHeader /><section className="page-heading"><p className="eyebrow"><T>{"The independent football archive"}</T></p><h1><T>{"Selected"}</T> <em><T>{"work."}</T></em></h1></section><section className="section-wrap archive-section"><PortfolioCollectionNav/><PublicArchiveStats projects={p}/><EasterEgg id="portfolio"/><Archive projects={p} initialParams={initialParams} /></section><SiteFooter /></main>;
}
