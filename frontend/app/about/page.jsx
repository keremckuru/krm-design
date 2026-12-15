import EasterEgg from '@/components/easter-egg';
import WorkArtwork from './work-artwork';
import {T} from '@/components/preferences';
import {SiteHeader} from '@/components/site-header';
import {SiteFooter} from '@/components/site-footer';
import {aboutMaster as copy,aboutWork,aboutSocials,aboutProjectSlugs,aboutProjectImages} from '@/lib/about-content';
import {catalog} from '@/lib/store';
import MediaImage from '@/components/media-image';
import './about.css';

export default async function AboutPage(){
 const slugs=aboutProjectSlugs(process.env),images=slugs.esports?aboutProjectImages(await catalog(),slugs):{};
 return <main className="about-editorial"><SiteHeader/>
  <header className="about-identity about-shell">
   <p className="eyebrow"><T>About</T></p>
   <div className="about-identity-grid"><h1>Kerem Can<br/>Kuru</h1><div className="about-identity-note"><p className="about-discipline"><T>{copy.discipline}</T></p><p><T>Edirne, Türkiye</T></p><p><T>{copy.established}</T></p></div></div>
  </header>
  <section className="about-practice about-shell about-split" aria-labelledby="about-practice-title"><h2 id="about-practice-title"><T>{copy.practice}</T></h2><div className="about-prose"><p className="about-opening"><T>{copy.introduction}</T></p><p><T>{copy.practiceBody}</T></p><p><T>{copy.range}</T></p></div></section>
  <section className="about-selected about-shell" aria-labelledby="about-selected-title"><h2 id="about-selected-title"><T>{copy.selected}</T></h2>{aboutWork.map(work=><article className={'about-work'+(images[work.id]?' has-image':'')} key={work.id}><div className="about-work-title"><p className="about-work-role"><T>{work.role}</T></p><h3>{work.id==='esports'?<T>{work.name}</T>:work.name}</h3></div><div className="about-work-story"><p><T>{work.body}</T></p><WorkArtwork id={work.id}/>{work.id==='esports'&&images[work.id]&&<a className="about-work-image" href={'/projects/'+images[work.id].slug}><MediaImage src={images[work.id].src} alt={images[work.id].title} width={1200} height={1500} sizes="(max-width:767px) 90vw, 55vw" style={{width:'100%',height:'auto',objectFit:'contain'}} loading="lazy"/></a>}</div></article>)}</section>
  <section className="about-platform about-shell about-split" aria-labelledby="about-platform-title"><h2 id="about-platform-title"><T>{copy.developed}</T></h2><div className="about-prose"><p className="about-opening"><T>{copy.platform}</T></p><p><T>{copy.platformBody}</T></p></div></section>
  <section className="about-elsewhere about-shell about-split" aria-labelledby="about-elsewhere-title"><h2 id="about-elsewhere-title"><T>{copy.elsewhere}</T></h2><div><nav className="about-socials" aria-labelledby="about-elsewhere-title">{aboutSocials(process.env).map(link=><a href={link.href} key={link.label} target={link.external?'_blank':undefined} rel={link.external?'noopener noreferrer':undefined}><T>{link.label}</T><span aria-hidden="true">↗</span></a>)}</nav><p className="about-availability"><T>{copy.available}</T></p><EasterEgg id="about"/></div></section>
 <SiteFooter/></main>;
}
