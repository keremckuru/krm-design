// An optional, separate pair of product renders. Never infer from gallery order.
export const renderSides=['front','back'];
export const renderSideLabels={front:'Front view',back:'Back view'};
export const renderImagePath=/^\/(images\/[a-zA-Z0-9_-]+\.(webp|png|jpg)|api\/media\/[a-f0-9-]+\.webp)$/;
export function renderViewEntries(project){
 const views=project?.renderViews;
 if(!views||typeof views!=='object'||Array.isArray(views))return [];
 return renderSides.flatMap(side=>typeof views[side]==='string'&&renderImagePath.test(views[side])?[{side,src:views[side]}]:[]);
}
export function setRenderSide(views,side,src){
 const next=Object.fromEntries(renderViewEntries({renderViews:views}).map(item=>[item.side,item.src]));
 if(renderSides.includes(side)){if(src&&renderImagePath.test(src))next[side]=src;else if(src===null)delete next[side];}
 return Object.keys(next).length?next:null;
}
export function renderDimensionsMismatch(project){
 const entries=renderViewEntries(project);
 if(entries.length!==2)return false;
 const [a,b]=entries.map(({src})=>project.imageDimensions?.[src]);
 return !!(a?.width&&a?.height&&b?.width&&b?.height&&(a.width!==b.width||a.height!==b.height));
}
