import { catalog } from '@/lib/store';
import {publicProjects} from '@/lib/portfolio-discovery';
import {recordedModified} from '@/lib/project-seo';

export default async function sitemap() {
    const projects = publicProjects(await catalog());

    const projectUrls = projects.map((project) => ({
        url: `https://krmdesign.vercel.app/projects/${project.slug}`,
        ...(recordedModified(project)?{lastModified:recordedModified(project)}:{}),
        changeFrequency: 'weekly',
        priority: 0.8,
    }));

    return [
        {
            url: 'https://krmdesign.vercel.app',
            changeFrequency: 'yearly',
            priority: 1,
        },
        {
            url: 'https://krmdesign.vercel.app/projects',
            changeFrequency: 'monthly',
            priority: 0.8,
        },
        {
            url: 'https://krmdesign.vercel.app/world',
            changeFrequency: 'monthly',
            priority: 0.9,
        },
        {
            url: 'https://krmdesign.vercel.app/about',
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
            changeFrequency: 'yearly',
            priority: 0.5,
        },
        ...projectUrls,
    ];
}
