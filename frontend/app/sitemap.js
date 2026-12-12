import { catalog } from '@/lib/store';

export default async function sitemap() {
    const projects = await catalog();

    const projectUrls = projects.map((project) => ({
        url: `https://krmdesign.vercel.app/projects/${project.slug}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
    }));

    return [
        {
            url: 'https://krmdesign.vercel.app',
            lastModified: new Date(),
            changeFrequency: 'yearly',
            priority: 1,
        },
        {
            url: 'https://krmdesign.vercel.app/projects',
            lastModified: new Date(),
            changeFrequency: 'monthly',
            priority: 0.8,
        },
        {
            url: 'https://krmdesign.vercel.app/world',
            lastModified: new Date(),
            changeFrequency: 'monthly',
            priority: 0.9,
        },
        {
            url: 'https://krmdesign.vercel.app/about',
            lastModified: new Date(),
            changeFrequency: 'yearly',
            priority: 0.5,
        },
        {
            url: 'https://krmdesign.vercel.app/info',
            changeFrequency: 'yearly',
            priority: 0.5,
        },
        {
            url: 'https://krmdesign.vercel.app/contact',
            lastModified: new Date(),
            changeFrequency: 'yearly',
            priority: 0.5,
        },
        ...projectUrls,
    ];
}
