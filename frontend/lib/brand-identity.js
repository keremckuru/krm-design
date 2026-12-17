// Brand identity is independent of the authored project title and URL.
// Legacy values are projected at read time; only explicit edits write metadata.
export const MAX_COLLABORATIONS = 5;
export const MAX_BRAND_LENGTH = 150;
const separator = /\s*×\s*|\s+[xX]\s+/u;
export const cleanBrand = value => typeof value === 'string' ? value.normalize('NFC').trim().replace(/\s+/gu, ' ') : '';
export const brandKey = value => cleanBrand(value).toLocaleLowerCase('en-US');
// Archive display casing must not inherit Turkish dotted-I transformations.
export const uppercaseBrandLabel = value => cleanBrand(value).toLocaleUpperCase('en-US');
const splitLegacy = value => {
  const raw = cleanBrand(value);
  const parts = raw.split(separator).map(cleanBrand);
  return parts.every(Boolean) ? parts : [raw];
};
export function normalizeBrandIdentity(identity) {
  return {primary:cleanBrand(identity?.primary), collaborations:Array.isArray(identity?.collaborations)?identity.collaborations.map(cleanBrand).filter(Boolean):[]};
}
export const brandDisplay = identity => [identity.primary,...identity.collaborations].filter(Boolean).join(' × ');
export function brandIdentityError(identity) {
  const {primary,collaborations} = normalizeBrandIdentity(identity);
  const names = [primary,...collaborations].filter(Boolean);
  if(collaborations.length && !primary)return 'Enter a primary brand first.';
  if(collaborations.length > MAX_COLLABORATIONS)return 'Use at most five collaboration brands.';
  if(names.some(name=>separator.test(name)))return 'Enter each brand separately.';
  if(new Set(names.map(brandKey)).size!==names.length)return 'Each brand must be unique.';
  if(brandDisplay({primary,collaborations}).length > MAX_BRAND_LENGTH)return 'Combined brand name must be at most 150 characters.';
  return '';
}
export function projectBrandIdentity(project={}) {
  if(typeof project.brandIdentity?.primary==='string' && Array.isArray(project.brandIdentity.collaborations) &&
     project.brandIdentity.collaborations.every(v=>typeof v==='string') && !brandIdentityError(project.brandIdentity)) {
    return normalizeBrandIdentity(project.brandIdentity);
  }
  const [primary='',...collaborations] = splitLegacy(project.brand);
  return {primary,collaborations};
}
export function projectBrands(project) {
  const {primary,collaborations}=projectBrandIdentity(project);
  return [primary,...collaborations].filter(Boolean);
}
export function brandOptions(projects) {
  const options=new Map();
  for(const project of projects)for(const name of projectBrands(project)){
    const key=brandKey(name),current=options.get(key);
    // A stable display label even when project order changes. No synthetic aliases.
    if(!current || name.localeCompare(current,'en',{sensitivity:'variant'})<0)options.set(key,name);
  }
  return [...options.values()];
}
export function matchesBrand(project,value) {
  const key=brandKey(value);
  if(!key)return false;
  const names=projectBrands(project);
  if(names.some(name=>brandKey(name)===key) || brandKey(project.brand)===key)return true;
  // Compatibility with previously shared URLs using full collaboration labels.
  const parts=splitLegacy(value).map(brandKey);
  return parts.length>1 && parts.length===names.length && parts.every((part,i)=>part===brandKey(names[i]));
}
export function resolveBrandFilter(projects,value) {
  if(typeof value!=='string'||!value.trim()||value.length>MAX_BRAND_LENGTH)return '';
  return brandOptions(projects).find(name=>brandKey(name)===brandKey(value)) ||
    (projects.some(project=>matchesBrand(project,value))?value:'');
}
export function shareBrand(a,b) {
  const keys=new Set(projectBrands(a).map(brandKey));
  return projectBrands(b).some(name=>keys.has(brandKey(name)));
}
// Legacy clients can continue to send only brand. Drop stale structured
// metadata on a real legacy edit; retain it on unrelated writes.
export function applyBrandChange(data,previous,input) {
  if(Object.hasOwn(input,'brandIdentity') && input.brandIdentity!==undefined){
    if(input.brandIdentity===null)delete data.brandIdentity;
    else {
      data.brandIdentity=normalizeBrandIdentity(input.brandIdentity);
      data.brand=brandDisplay(data.brandIdentity);
    }
  }else if(Object.hasOwn(input,'brand') && input.brand!==previous?.brand){
    delete data.brandIdentity;
  }
  return data;
}
