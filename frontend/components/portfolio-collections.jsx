import Link from '@/components/site-link';
import {T} from '@/components/preferences';
import {Artwork} from './creative/shared';
import './portfolio-collections.css';
import {mediaThumbnailUrl} from '@/lib/media';

export function PortfolioCollectionNav({collections=false}){
 return <nav className="portfolio-collection-nav" aria-label="Portfolio">
  <Link href="/projects" aria-current={!collections?'page':undefined}><T>All projects</T></Link>
  <Link href="/projects/collections" aria-current={collections?'page':undefined}><T>Collections</T></Link>
 </nav>;
}
export function CollectionIndex({collections}){
 if(!collections.length)return <p className="portfolio-collection-empty"><T>No collections yet</T></p>;
 return <div className="portfolio-collections-grid">{collections.map(collection=><Link key={collection.id} href={'/projects/collections?collection='+encodeURIComponent(collection.id)} className="portfolio-collection-card" data-collection-id={collection.id}>
  {collection.thumbnail?<div className="portfolio-collection-custom-cover"><img src={mediaThumbnailUrl(collection.thumbnail)} alt="" loading="lazy" decoding="async"/></div>:<div className={'portfolio-collection-preview'+(collection.projects.length>=3?' has-three':'')} aria-hidden="true">{collection.projects.slice(0,3).map((p,i)=><div className="portfolio-collection-cover" key={p.slug}><Artwork project={p} previewOnly sizes="(max-width:600px) 40vw, 19vw" loading="lazy"/></div>)}</div>}
  <div className="portfolio-collection-caption"><div><h2>{collection.title}</h2><span>{collection.projects.length} <T>Projects</T></span></div><span className="portfolio-collection-arrow" aria-hidden="true">↗</span></div>
 </Link>)}</div>;
}
export function CollectionDetail({collection}){
 return <section className="portfolio-collection-detail">
  <Link href="/projects/collections" className="portfolio-collection-back">← <T>Collections</T></Link>
  <div className="portfolio-collection-heading"><div><h1>{collection.title}</h1>{collection.description&&<p>{collection.description}</p>}</div><span>{collection.projects.length} <T>Projects</T></span></div>
  {collection.banner&&<div className="portfolio-collection-banner"><img src={collection.banner} alt="" loading="eager" decoding="async"/></div>}
  <div className="portfolio-collection-works">{collection.projects.map(p=><Link key={p.slug} href={'/projects/'+p.slug} className="portfolio-collection-work" data-project-cover={p.slug}><div className="portfolio-collection-art"><Artwork project={p} sizes="(max-width:600px) 46vw, (max-width:1000px) 31vw, 24vw" loading="lazy"/></div><div className="portfolio-collection-caption"><h2>{p.title}</h2><span aria-hidden="true">↗</span></div></Link>)}</div>
 </section>;
}
