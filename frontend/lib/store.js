import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { initialProjects } from './catalog.js';
import { backendBase, cloudEnvironment } from './backend.js';
import {discoveryMetadata} from './portfolio-discovery.js';
import {publicReadTimeout} from './public-read-budget.js';

function getBackendBase() {
    return backendBase();
}

async function fetchBackend(path, authenticated, headers) {
    const url = getBackendBase() + '/api/' + path;
    const cloud = cloudEnvironment();
    const timeout = publicReadTimeout(path, authenticated, cloud);
    if (!cloud || authenticated) {
        return fetch(url, { cache: 'no-store', headers, signal: AbortSignal.timeout(timeout) });
    }
    const started = Date.now();
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const response = await fetch(url, { cache: 'no-store', headers, signal: AbortSignal.timeout(timeout) });
            if (response.ok || ![502, 503, 504].includes(response.status) || attempt === 1 || Date.now() - started >= Math.max(0, timeout - 5000)) {
                return response;
            }
        } catch (error) {
            if (attempt === 1 || Date.now() - started >= Math.max(0, timeout - 5000)) throw error;
        }
        await new Promise(resolve => setTimeout(resolve, 1500));
    }
    throw new Error('Portfolio service unavailable');
}

async function get(path, authenticated = false) {
    const headers = {};
    if (authenticated) headers.Cookie = (await cookies()).toString();
    const response = await fetchBackend(path, authenticated, headers);
    if (!response.ok) throw new Error('Portfolio service unavailable');
    return response.json();
}

const getPublic = cache(path => get(path, false));

export async function catalog() {
    await connection();
    try {
        return await getPublic('catalog');
    } catch {
        if (cloudEnvironment()) throw new Error('Portfolio service unavailable');
        return initialProjects;
    }
}

export async function siteSettings() {
    await connection();
    try {
        return await getPublic('public-settings');
    } catch {
        if (cloudEnvironment()) throw new Error('Portfolio service unavailable');
        return { email: 'kerim.kuru59@gmail.com', terms: '' };
    }
}

export async function homepageHero() {
    await connection();
    try { return await getPublic('homepage-hero'); }
    catch {
        if (cloudEnvironment()) throw new Error('Portfolio service unavailable');
        return {mode:'manual',project:initialProjects.find(p=>p.featured)||null};
    }
}

export async function adminAccount() {
    await connection();
    try {
        return await get('auth/me', true);
    } catch {
        return null;
    }
}

export async function isAdmin() { return Boolean(await adminAccount()); }

export function sliceForClient(projects) {
    return projects.map(p => {
        const { description, images, contentBlocks, renderViews, instagramUrl, imageDimensions, ...rest } = p;
        const selected=images?.length?[images[0]]:[];
        return { ...rest, images:selected,...(imageDimensions?{imageDimensions:Object.fromEntries(selected.filter(src=>imageDimensions[src]).map(src=>[src,imageDimensions[src]]))}:{}) };
    });
}

export function sliceForDiscovery(projects) {
    const compact=sliceForClient(projects);
    return compact.map((p,index)=>({...p,discovery:discoveryMetadata(projects[index])}));
}
