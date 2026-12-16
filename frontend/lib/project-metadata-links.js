// Reuse the archive's canonical query contract and the identities already
// present in its public catalog. Display labels never become URL values.
import {brandKey,brandOptions,projectBrands} from './brand-identity.js';
import {countryIdentifier} from './country-localization.js';
import {portfolioDefaults,portfolioQuery,publicProjects} from './portfolio-discovery.js';

const text=value=>typeof value==='string'&&value.trim() ? value : '';
const normalized=value=>text(value).trim().normalize('NFC').toLocaleLowerCase('en-US');
const countryKey=value=>countryIdentifier(value)||normalized(value);
const archiveHref=filters=>{
  const query=portfolioQuery({...portfolioDefaults,...filters});
  return query?'/projects?'+query:null;
};
const filterValue=(value,defaultValue)=>Boolean(text(value)&&value!==defaultValue&&value!=='__all');

export function projectMetadataLinks(project,projects) {
  const empty={team:null,country:null,brands:[]},available=publicProjects(projects);
  if(!project||project.published!==true||project.deleted||!available.some(item=>item.slug===project.slug))return empty;
  const team=text(project.team),country=text(project.country),kind=project.kind;
  const hasCountry=filterValue(country,portfolioDefaults.country);
  const countryLink=country?{label:country,translate:true,href:hasCountry?archiveHref({country}):null}:null;
  const nationalLabel=kind==='National'&&!!team&&!!country&&countryKey(team)===countryKey(country);
  // Same named clubs in different countries must not be silently combined.
  // Use the existing exact country filter only when geography is ambiguous.
  const sameTeam=available.filter(item=>item.team===team);
  const ambiguousCountry=hasCountry&&sameTeam.some(item=>countryKey(item.country)!==countryKey(country));
  const ambiguousKind=['Club','National'].includes(kind)&&sameTeam.some(item=>item.kind!==kind);
  const teamLink=team?{
    label:nationalLabel?'National team':team,translate:nationalLabel,
    href:filterValue(team,portfolioDefaults.team)?archiveHref({
      team,...(ambiguousCountry?{country}:{}),...((nationalLabel||ambiguousKind)?{kind}:{}),
    }):null,
  }:null;
  const labels=new Map(brandOptions(available).map(name=>[brandKey(name),name])),seen=new Set();
  const brands=projectBrands(project).flatMap(label=>{
    const key=brandKey(label);if(!key||seen.has(key))return [];seen.add(key);
    const canonical=labels.get(key);
    return [{label,href:filterValue(canonical,portfolioDefaults.brand)?archiveHref({brand:canonical}):null}];
  });
  return {team:teamLink,country:countryLink,brands};
}
