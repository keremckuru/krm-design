// Only reuse metadata the owner has already saved. No external team database,
// inferred geography, or changes to previous projects.
import {countryIdentifier} from './country-localization.js';

const clean = value => typeof value === 'string' ? value.trim().normalize('NFC').replace(/\s+/gu,' ') : '';
const identity = value => clean(value).toLocaleLowerCase('en-US');
const searchKey = value => identity(value).normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/gu,'i');
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;

export function buildTeamSuggestions(projects) {
  const groups = new Map();
  for (const row of projects) {
    if (!row || row.deleted) continue;
    const team = typeof row.team==='string'?row.team.trim():'';
    const country = typeof row.country==='string'?row.country.trim():'';
    if (!team || team.length > 100 || country.length > 100) continue;
    const key = JSON.stringify([identity(team),countryIdentifier(country)||identity(country)]);
    if (!groups.has(key)) groups.set(key,{key,count:0,variants:new Map()});
    const group=groups.get(key),variantKey=JSON.stringify([team,country]);
    const variant=group.variants.get(variantKey)||{team,country,count:0};
    variant.count++; group.count++; group.variants.set(variantKey,variant);
  }
  return [...groups.values()].map(({key,count,variants})=>{
    // Pick an actual authored team/country pair. Frequency first; stable tie
    // break independent of current project order. Country aliases stay distinct
    // when they represent distinct football identities (e.g. England and UK).
    const [best]=[...variants.entries()].sort(([ak,a],[bk,b])=>b.count-a.count||compare(ak,bk))[0];
    const {team,country}=variants.get(best);
    return {key,team,country,count};
  });
}

export function findTeamSuggestions(suggestions,query,locale='en',limit=8) {
  const q=searchKey(query),collator=new Intl.Collator(locale,{sensitivity:'base',numeric:true});
  return suggestions.map(item=>{
    const key=searchKey(item.team);
    return {item,rank:q?(key===q?0:key.startsWith(q)?1:key.includes(q)?2:3):0};
  }).filter(entry=>entry.rank<3)
    .sort((a,b)=>a.rank-b.rank||b.item.count-a.item.count||collator.compare(a.item.team,b.item.team)||collator.compare(a.item.country,b.item.country)||compare(a.item.key,b.item.key))
    .slice(0,limit).map(entry=>entry.item);
}

export function selectTeamSuggestion(project,suggestion,{isNew=false}={}) {
  if (!suggestion || !clean(suggestion.team)) return project;
  return {...project,team:suggestion.team,...(isNew&&clean(suggestion.country)?{country:suggestion.country}:{})};
}
