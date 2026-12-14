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
import { catalog, sliceForClient } from '@/lib/store';
import {cookies} from 'next/headers';
import {projectMetadata} from '@/lib/project-seo';

export const dynamic = 'force-dynamic';

export default async function Project({ params, searchParams }) {
    const { slug } = await params;

    // We fetch EVERYTHING so we don't rely on standard APIs on the old render server
    const all = publicProjects(await catalog());
    const currentIndex = all.findIndex(item => item.slug === slug);
    const p = all[currentIndex];
    if (!p) notFound();
    
    const previews=sliceForClient(all);
    const previous=previews[currentIndex-1]||null,next=previews[currentIndex+1]||null;
    const related=sliceForClient(relatedProjects(p,all));
    const {lang:sharedLocale}=await searchParams;
    return (
        <main>
            <SiteHeader />
            <section className="page-heading">
                <ArchiveReturnLink/>
                <h1 className="project-title">{p.title}</h1>
                <div className="case-tags">
                    {p.archiveId&&<span className="archive-identifier">{p.archiveId}</span>}
                    <span><T>{p.country}</T></span>
                    <span>{p.brand}</span>
                    <span>{p.year}</span><DesignDate value={p.designDate}/>
                    <span><T>{p.status}</T></span>
                </div>
            </section>

            <div className="case-gallery"><ProjectGallery key={p.slug} project={{slug:p.slug,title:p.title,country:p.country,year:p.year,palette:p.palette,images:p.images,imageDimensions:Object.fromEntries(p.images.filter(src=>p.imageDimensions?.[src]).map(src=>[src,p.imageDimensions[src]]))}}/></div>

            <section className="case-description">
                <p className="eyebrow"><T>{"Design / Kerem Can Kuru"}</T></p>
                <div>
                    <ProjectDescription text={p.description} lead={p.descriptionEmphasis?.lead} closing={p.descriptionEmphasis?.closing}/>
                    {p.status === 'Concept' && <small><T>{"Independent concept. Not an official collaboration or endorsement by the featured clubs or brands."}</T></small>}
                </div>
            </section>

            <ProjectContent project={p}/>
            <ProjectDiscovery current={{slug:p.slug,title:p.title}} projects={previews} previous={previous} next={next} related={related} sharedLocale={sharedLocale}/>

            <section className="closing">
                <p><T>{"Have something in mind?"}</T></p>
                <Link href="/contact"><T>{"Start a project ↗"}</T></Link>
            </section>
            <SiteFooter />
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
