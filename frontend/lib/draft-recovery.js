export function recoveryStore(storage, identity) {
  const prefix = 'krm:recovery:v1:' + identity + ':';
  return {
    keys() {
      return Array.from({length:storage.length}, (_, index)=>storage.key(index))
        .filter(key=>key?.startsWith(prefix)).map(key=>key.slice(prefix.length));
    },
    read(slug) {
      const value = JSON.parse(storage.getItem(prefix + slug) || 'null');
      return value?.project && value.version === 1 ? value : null;
    },
    write(slug, project) {
      const fields = ['slug', 'title', 'team', 'country', 'kind', 'brand', 'brandIdentity', 'kitCollection', 'year', 'description',
        'images', 'status', 'published', 'featured', 'homepage', 'palette', 'imageDimensions',
        'contentBlocks', 'renderViews', 'instagramUrl', 'scheduledAt', 'translations', 'designCount', 'designDate', 'descriptionEmphasis'];
      const data = Object.fromEntries(fields.filter(key => Object.hasOwn(project, key)).map(key => [key, project[key]]));
      storage.setItem(prefix + slug, JSON.stringify({version: 1, project: data, revision: project.revision ?? null, at: Date.now()}));
    },
    discard(slug) { storage.removeItem(prefix + slug); },
    clear() {
      for (let i = storage.length - 1; i >= 0; i--) {
        const key = storage.key(i);
        if (key?.startsWith(prefix)) storage.removeItem(key);
      }
    },
  };
}

export function restoreRecovery(current, draft) {
  const restored={...current, ...draft.project, revision: draft.revision ?? undefined};
  if(Object.hasOwn(draft.project,'brand') && !Object.hasOwn(draft.project,'brandIdentity') && draft.project.brand!==current.brand)delete restored.brandIdentity;
  return restored;
}
