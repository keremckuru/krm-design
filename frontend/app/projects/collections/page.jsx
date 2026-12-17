import ProjectTransition from '@/components/creative/project-transition';
import {SiteHeader} from '@/components/site-header';
import {SiteFooter} from '@/components/site-footer';
import {T} from '@/components/preferences';
import {PortfolioCollectionNav,CollectionIndex,CollectionDetail} from '@/components/portfolio-collections';
import {catalog,siteSettings,sliceForClient} from '@/lib/store';
import {portfolioCollections} from '@/lib/exhibition';
import {pageMetadata} from '@/lib/page-metadata';
export const generateMetadata=()=>pageMetadata('/projects/collections','Collections','The independent football archive');
export default async function Collections({searchParams}){
 const params=await searchParams;
 let collections;
 try{
  const [projects,settings]=await Promise.all([catalog(),siteSettings().catch(()=>({}))]);
  const compact=sliceForClient(projects),bySlug=new Map(compact.map(p=>[p.slug,p]));
  collections=Array.isArray(settings.collectionCatalog)?settings.collectionCatalog.map(c=>({...c,projects:c.slugs.map(s=>bySlug.get(s)).filter(Boolean)})).filter(c=>c.projects.length>=2):portfolioCollections(settings.exhibition,compact);
 }catch{
  return <main><SiteHeader/><section className="section-wrap"><h1><T>Archive temporarily unavailable</T></h1><p><T>Please refresh in a moment.</T></p></section><SiteFooter/></main>;
 }
 const selected=typeof params?.collection==='string'?collections.find(c=>c.id===params.collection):null;
 return <main><ProjectTransition/><SiteHeader/>{!selected&&<section className="page-heading"><p className="eyebrow"><T>Portfolio</T></p><h1><T>Collections</T></h1></section>}<section className="section-wrap archive-section"><PortfolioCollectionNav collections/>{selected?<CollectionDetail collection={selected}/>:<CollectionIndex collections={collections}/>}</section><SiteFooter/></main>;
}
