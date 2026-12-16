import {brandOptions} from './brand-identity.js';
import {countryIdentifier} from './country-localization.js';
export function archiveCounts(projects){const publicItems=projects.filter(p=>p.published===true&&!p.deleted);return {projects:publicItems.length,...Object.fromEntries(['country','team'].map(key=>[key,new Set(publicItems.map(p=>key==='country'?(countryIdentifier(p.country)||p.country?.trim().toLocaleLowerCase('en')):p[key]?.trim().toLocaleLowerCase('en')).filter(Boolean)).size])),brand:brandOptions(publicItems).length};}
