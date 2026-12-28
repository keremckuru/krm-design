// A public URL can select a project, never supply a title or an image URL.
export function projectContactUrl(slug) {
    return typeof slug === 'string' && /^[a-z0-9-]{1,100}$/.test(slug)
        ? '/contact?project=' + slug : '/contact';
}

export async function inquiryReference(slug, loadCatalog) {
    if (projectContactUrl(slug) === '/contact') return null;
    const projects = await loadCatalog();
    const p = projects.find(item => item.slug === slug && item.published === true && !item.deleted);
    if (!p) return null;
    return {slug: p.slug, title: p.title, image: p.images?.[0] || null};
}
