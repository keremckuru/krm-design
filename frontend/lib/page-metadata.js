import { cookies } from 'next/headers';
import { translate } from './translations';

// Language is cookie-selected at the same URL: no fictional locale routes/hreflang.
export async function pageMetadata(path, title, description) {
    const locale = (await cookies()).get('krm-language')?.value || 'en';
    const name = `${translate(title,locale)} — KRM Design`;
    const summary = translate(description,locale);
    return {
        title:name, description:summary, alternates:{canonical:path},
        openGraph:{title:name,description:summary,url:path,siteName:'KRM Design',type:'website',images:[{url:'/krmIconDarkMode.png'}]},
        twitter:{card:'summary_large_image',title:name,description:summary}
    };
}
