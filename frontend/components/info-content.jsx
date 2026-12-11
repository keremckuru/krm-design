import { T } from '@/components/preferences';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import Link from '@/components/site-link';
import { services, additions, standalone, resolveWorkingTerms } from '@/lib/studio-content';
export function InfoContent({stored}) {
    const terms=resolveWorkingTerms(stored);
    return <main><SiteHeader />
        <section className="page-heading"><p className="eyebrow"><T>Services / Process / Delivery</T></p><h1><T>Working</T> <em><T>together.</T></em></h1></section>
        <section className="info-services section-wrap" aria-labelledby="services-heading">
            <h2 id="services-heading" className="eyebrow"><T>Services</T></h2>
            {services.map((service,index)=><article className="service-row" key={service.id}>
                <header><p className="eyebrow">0{index+1}</p><h2><T>{service.name}</T></h2></header>
                <div>{service.intro && <p><T>{service.intro}</T></p>}<ul>{service.items.map(item=><li key={item}><T>{item}</T></li>)}</ul>{service.note && <p className="small-note"><T>{service.note}</T></p>}</div>
            </article>)}
        </section>
        <section className="info-additions section-wrap"><h2><T>Optional additions</T></h2><ul>{additions.map(item=><li key={item}><T>{item}</T></li>)}</ul><p><T>{standalone}</T></p><Link href="/contact" className="text-link"><T>Share your brief ↗</T></Link></section>
        <section className="info-list section-wrap" aria-labelledby="terms-heading"><h2 id="terms-heading" className="eyebrow"><T>Working terms</T></h2>{terms.map(([title,...paragraphs],index)=><article key={index}><h2><T>{title}</T></h2><div>{paragraphs.map((text,i)=><p key={i}><T>{text}</T></p>)}</div></article>)}</section>
        <SiteFooter />
    </main>;
}
