import { pageMetadata } from '@/lib/page-metadata';
import { siteSettings } from '@/lib/store';
import { InfoContent } from '@/components/info-content';
export const dynamic = 'force-dynamic';
export const generateMetadata = () => pageMetadata('/info','Working together','Services / Process / Delivery');
export default async function Info() {
    let stored='';
    try { stored=(await siteSettings()).terms || ''; } catch { /* Approved defaults stay readable. */ }
    return <InfoContent stored={stored} />;
}
