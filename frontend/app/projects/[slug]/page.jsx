import { T } from '@/components/preferences';
import { notFound } from 'next/navigation';
import Link from '@/components/site-link';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { Artwork } from '@/components/creative/shared';
import ProjectGallery from '@/components/creative/project-gallery';
import { NextProjectLink } from '@/components/creative/transition-provider';

import ProjectContent from '@/components/project-content';
import { catalog } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function Project({ params }) {
    const { slug } = await params;

    // We fetch EVERYTHING so we don't rely on standard APIs on the old render server
    const all = await catalog();
    const currentIndex = all.findIndex(item => item.slug === slug);
    const p = all[currentIndex];
    if (!p) notFound();
    
    const nextProject = all[(currentIndex + 1) % all.length];
    const nextImage=nextProject.images[0],nextDimensions=nextProject.imageDimensions?.[nextImage];
    const nextPreview={slug:nextProject.slug,title:nextProject.title,country:nextProject.country,year:nextProject.year,palette:nextProject.palette,images:[nextImage],imageDimensions:nextDimensions?{[nextImage]:nextDimensions}:undefined};

    return (
        <main>
            <SiteHeader />
            <section className="page-heading">
                <Link className="eyebrow" href="/projects"><T>{"← All projects"}</T></Link>
                <h1 className="project-title">{p.title}</h1>
                <div className="case-tags">
                    <span><T>{p.country}</T></span>
                    <span>{p.brand}</span>
                    <span>{p.year}</span>
                    <span><T>{p.status}</T></span>
                </div>
            </section>

            <div className="case-gallery"><ProjectGallery key={p.slug} project={{slug:p.slug,title:p.title,country:p.country,year:p.year,palette:p.palette,images:p.images,imageDimensions:Object.fromEntries(p.images.filter(src=>p.imageDimensions?.[src]).map(src=>[src,p.imageDimensions[src]]))}}/></div>

            <section className="case-description">
                <p className="eyebrow"><T>{"Design / Kerem Can Kuru"}</T></p>
                <div>
                    <p><T>{p.description}</T></p>
                    {p.status === 'Concept' && <small><T>{"Independent concept. Not an official collaboration or endorsement by the featured clubs or brands."}</T></small>}
                </div>
            </section>

            <ProjectContent project={p}/>
            <section className="next-project-teaser">
                <NextProjectLink project={nextPreview} className="next-project-card" data-project-slug={nextProject.slug}>
                    <div className="next-project-image">
                        <Artwork project={nextPreview} previewOnly/>
                    </div>
                    <div className="next-project-info">
                        <p className="eyebrow"><T>{"Next project"}</T></p>
                        <div><h2>{nextProject.title}</h2><p className="eyebrow">{nextProject.year} / <T>{nextProject.country}</T></p><span className="next-project-direction" aria-hidden="true">↗</span></div>
                    </div>
                </NextProjectLink>
            </section>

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
    const p = all.find(item => item.slug === slug);
    if (!p) return { title: "Project not found — KRM Design" };

    return {
        title: p.title + " — KRM Design",
        description: p.description?.slice(0, 160) || '',
        alternates: {canonical: `/projects/${p.slug}`},
        openGraph: {
            url: `/projects/${p.slug}`,
            title: p.title + " — KRM Design",
            description: p.description?.slice(0, 160) || '',
            images: [
                {
                    url: p.images[0],
                }
            ],
            type: 'article',
        }
    };
}
