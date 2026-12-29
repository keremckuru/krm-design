export const acquisitionService='Design rights';
export const rightsTypes=['license','exclusive','transfer'];
export const rightsStates=['available','reserved','acquired'];
export function acquisitionState(p){
  if(!p||p.status!=='Concept'||p.deleted||p.published!==true)return null;
  const a=p.acquisition;
  if(!a||!rightsStates.includes(a.state))return null;
  return a.state==='available'&&a.original!==true?null:a.state;
}
export const canAcquire=p=>acquisitionState(p)==='available';
export const acquisitionHref=slug=>'/contact?mode=acquire&project='+encodeURIComponent(slug);
