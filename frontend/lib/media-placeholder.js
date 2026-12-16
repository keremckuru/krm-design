// Reserve the intended image space without loading or inventing a media URL.
export function mediaPlaceholderStyle({width,height,fill=false,style}={}){
 if(fill)return {...style,position:'absolute',inset:0,width:'100%',height:'100%',minHeight:0,boxSizing:'border-box'};
 const valid=v=>Number.isFinite(Number(v))&&Number(v)>0;
 const ratio=valid(width)&&valid(height)?`${Number(width)} / ${Number(height)}`:undefined;
 return {width:valid(width)?Number(width):'100%',maxWidth:'100%',height:ratio?'auto':undefined,aspectRatio:ratio,minHeight:0,boxSizing:'border-box',...style};
}
