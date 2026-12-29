import RightsLink from '@/components/rights-link';
import {acquisitionState} from '@/lib/acquisition.js';
import ProjectTransition from '@/components/creative/project-transition';
import {DesignDate} from '@/components/design-date';
import { T } from '@/components/preferences';
import { notFound } from 'next/navigation';
import Link from '@/components/site-link';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import {ArchiveReturnLink,ProjectDiscovery} from '@/components/project-discovery';
import {publicProjects,relatedProjects} from '@/lib/portfolio-discovery';
import ProjectGallery from '@/components/creative/project-gallery';


import ProjectContent from '@/components/project-content';
import ProjectDescription from '@/components/project-description';
import {projectContactUrl} from '@/lib/project-inquiry';
import { catalog, sliceForClient } from '@/lib/store';
import {cookies} from 'next/headers';
import {projectMetadata} from '@/lib/project-seo';
import {projectMetadataLinks} from '@/lib/project-metadata-links';
import ProjectMetadataLinks from '@/components/project-metadata-links';
import KitCollection from '@/components/kit-collection';
import {publicKitCollection} from '@/lib/kit-collections';

export const dynamic = 'force-dynamic';

export default async function Project({ params, searchParams }) {
    const { slug } = await params;

    // We fetch EVERYTHING so we don't rely on standard APIs on the old render server
    const all = publicProjects(await catalog());
    const currentIndex = all.findIndex(item => item.slug === slug);
    const p = all[currentIndex];
    if (!p) notFound();
    
    const rights=acquisitionState(p);
    const contactHref=projectContactUrl(p.slug);
    const previews=sliceForClient(all);
    const previous=previews[currentIndex-1]||null,next=previews[currentIndex+1]||null;
    const collection=publicKitCollection(p,all);
    const collectionSlugs=new Set(collection?.members.map(member=>member.slug)||[]);
    const related=sliceForClient(relatedProjects(p,all.filter(member=>!collectionSlugs.has(member.slug))));
    const {lang:sharedLocale}=await searchParams;
    return (
        <main>
            <ProjectTransition/>
            <SiteHeader contactHref={contactHref} />
            <section className="page-heading">
                <ArchiveReturnLink/>
                <h1 className="project-title">{p.title}</h1>
                <div className="case-tags project-metadata-tags">
                    {p.archiveId&&<span className="archive-identifier">{p.archiveId}</span>}
                    <ProjectMetadataLinks metadata={projectMetadataLinks(p,all)}/>
                    <span>{p.year}</span><DesignDate value={p.designDate}/>
                    <span><T>{p.status}</T></span>
                </div>
                {rights&&<RightsLink state={rights} slug={p.slug}/>}
            </section>

            <div className="case-gallery"><ProjectGallery key={p.slug} project={{slug:p.slug,title:p.title,country:p.country,year:p.year,palette:p.palette,images:p.images,renderViews:p.renderViews,imageDimensions:Object.fromEntries(p.images.filter(src=>p.imageDimensions?.[src]).map(src=>[src,p.imageDimensions[src]]))}}/></div>

            {collection&&<KitCollection collection={{title:collection.title,members:sliceForClient(collection.members)}} current={p.slug}/>}

            <section className="case-description">
                <p className="eyebrow"><T>{"Design / Kerem Can Kuru"}</T></p>
                <div>
                    <ProjectDescription text={p.description} lead={p.descriptionEmphasis?.lead} closing={p.descriptionEmphasis?.closing}/>
                    {p.status === 'Concept' && <small><T>{"Independent concept. Not an official collaboration or endorsement by the featured clubs or brands."}</T></small>}
                </div>
            </section>

            <ProjectContent project={p}/>
            <ProjectDiscovery current={{slug:p.slug,title:p.title}} projects={previews} previous={previous} next={next} related={related} sharedLocale={sharedLocale}/>

            <section className="closing project-inquiry-cta">
                <p><T>{"Inspired by this project?"}</T></p>
                <Link href={contactHref}><T>{"Start a project ↗"}</T></Link>
            </section>
            <SiteFooter contactHref={contactHref} />
        </main>
    );
}


export async function generateMetadata({ params }) {
    const { slug } = await params;
    const all = await catalog();
    const p = publicProjects(all).find(item => item.slug === slug);
    if (!p) return projectMetadata(null);

    return projectMetadata(p,(await cookies()).get('krm-language')?.value||'en');
}
