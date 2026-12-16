import {explicitCopyFor} from './translations.js';

import {locales} from './locale-registry.js';
export const languageCodes = locales.map(([code])=>code);

export function projectCoverage(project, locale) {
  const fields = [
    ['Title', 'title', project.title],
    ['Description', 'description', project.description],
    ...(project.contentBlocks || []).flatMap((block, index) => [
      [`Content ${index + 1} heading`, null, block.heading],
      [`Content ${index + 1} description`, null, block.description],
    ]),
  ].filter(([, , value]) => typeof value === 'string' && value.trim());
  const missing = [];
  let archived = 0;
  for (const [label, key, value] of fields) {
    if (locale === 'en' || (key === 'description' && explicitCopyFor(value.trim(), locale))) continue;
    missing.push(label);
    if (key && typeof project.translations?.[locale]?.[key] === 'string' && project.translations[locale][key].trim()) archived++;
  }
  return {total: fields.length, missing, archived};
}
