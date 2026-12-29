import RightsForm from '@/components/rights-form';
import {canAcquire} from '@/lib/acquisition.js';
import {pageMetadata} from '@/lib/page-metadata';
import {SiteHeader} from '@/components/site-header';
import {SiteFooter} from '@/components/site-footer';
import {QuoteBuilder} from '@/components/quote-builder';
import {catalog,siteSettings} from '@/lib/store';
import {publicProjects} from '@/lib/portfolio-discovery';

export const generateMetadata = () => pageMetadata('/contact','Contact','Have something in mind?');
export const dynamic = 'force-dynamic';

export default async function Contact({searchParams}) {
    const {project,mode} = await searchParams;
    const [email,projects] = await Promise.all([
        siteSettings().then(settings=>settings.email || '').catch(()=>''),
        catalog().then(list=>publicProjects(list).map(p=>({
            slug:p.slug,title:p.title,team:p.team,image:p.images?.[0]||null,available:canAcquire(p)
        }))).catch(()=>[])
    ]);
    const reference=projects.find(p=>p.slug===project)||null;
    return <main>
        <SiteHeader/>
        {mode==='acquire'?<RightsForm project={reference?.available?reference:null}/>:<QuoteBuilder email={email} projects={projects} reference={reference} quick={mode==='quick'}/> }
        <SiteFooter/>
    </main>;
}
