import {cookies} from 'next/headers';
import {randomProjectLabel} from '@/lib/discovery-copy';
import { pageMetadata } from '@/lib/page-metadata';
export const generateMetadata = () => pageMetadata('/world',"World index","Explore by geography");
import { T } from '@/components/preferences';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { WorldIndex } from '@/components/world-index';
import { catalog, sliceForClient } from '@/lib/store';
export const dynamic = 'force-dynamic';
export default async function World() { const projects = sliceForClient(await catalog()); const randomLabel=randomProjectLabel((await cookies()).get('krm-language')?.value); return <main className="world-page"><SiteHeader /><a href="/random" title={randomLabel} aria-label={randomLabel} className="floating-random-bttn">🎲</a><section className="page-heading"><p className="eyebrow"><T>{"Explore by geography"}</T></p><h1><T>{"World"}</T> <em><T>{"index."}</T></em></h1></section><WorldIndex projects={projects} /><SiteFooter /></main>; }
