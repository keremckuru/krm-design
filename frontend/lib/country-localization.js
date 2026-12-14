import {countryIso} from './country-data.js';
import {isLocale} from './locale-registry.js';

const aliases = {
    'united states of america':'us', usa:'us', 'u.s.a.':'us', 'u.s.':'us',
    'united kingdom of great britain and northern ireland':'gb', uk:'gb',
    'czech republic':'cz', czechia:'cz', 'republic of korea':'kr',
    'republic of ireland':'ie', 'bosnia and herzegovina':'ba',
};
const names = new Map(Object.entries(countryIso).map(([name, code]) => [name.normalize('NFC').toLowerCase(),code]));
const regions = new Set([...Object.values(countryIso),...Object.values(aliases)]);
const displays = new Map();
const football = {'gb-eng':'England','gb-sct':'Scotland','gb-wls':'Wales','gb-nir':'Northern Ireland'};

export function countryIdentifier(value) {
    if(typeof value!=='string')return undefined;
    const normalized=value.trim().normalize('NFC').toLowerCase();
    if(names.has(normalized))return names.get(normalized);
    if(Object.hasOwn(aliases,normalized))return aliases[normalized];
    if((/^[A-Z]{2}$/.test(value.trim())||Object.hasOwn(football,normalized))&&regions.has(normalized))return normalized;
}

export function countryDisplayName(value,locale,footballLabel) {
    const id=countryIdentifier(value);
    if(!id)return undefined;
    const language=isLocale(locale)?locale:'en';
    if(Object.hasOwn(football,id))return footballLabel?.(football[id],language)||football[id];
    if(id==='tr'&&language==='tr')return 'Türkiye';
    if(!displays.has(language))displays.set(language,new Intl.DisplayNames(language,{type:'region',fallback:'none'}));
    return displays.get(language).of(id.toUpperCase())||value;
}
