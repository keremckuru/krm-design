'use client';
import {useAdminPreferences} from './admin-language';
import {mediaThumbnailUrl} from '../lib/media';
import {renderSides,renderSideLabels,renderDimensionsMismatch} from '../lib/render-views';

export default function RenderViewEditor({project,disabled,onUpload,onRemove}){
 const {t}=useAdminPreferences();
 return <details className="editor-section wide render-editor">
   <summary>{t('Render views')}{(project.renderViews?.front||project.renderViews?.back)&&<> · {Number(!!project.renderViews.front)+Number(!!project.renderViews.back)}/2</>}</summary>
   <div className="render-editor-fields">
     <p className="render-editor-hint">{t('Optional. Use transparent PNGs on matching 4:5 canvases (1600 × 2000 recommended). Keep the jersey in the same position in both views.')}</p>
     {renderSides.map(side=>{
       const src=project.renderViews?.[side],dimensions=project.imageDimensions?.[src];
       return <div className="render-editor-slot" key={side}>
         <strong>{t(renderSideLabels[side])}</strong>
         {src&&<div className="render-editor-preview"><img src={mediaThumbnailUrl(src)} alt={t(renderSideLabels[side])} loading="lazy" decoding="async"/></div>}
         {dimensions&&<small>{dimensions.width} × {dimensions.height}</small>}
         <label>{t(src?'Replace render':'Upload render')}<input type="file" aria-label={t(renderSideLabels[side])+' — '+t(src?'Replace render':'Upload render')} accept="image/png,image/jpeg,image/webp" disabled={disabled} onChange={e=>{if(e.target.files?.length)onUpload(side,e.target.files);e.target.value='';}}/></label>
         {src&&<button type="button" disabled={disabled} onClick={()=>onRemove(side)}>{t('Remove render')}</button>}
       </div>;
     })}
     {renderDimensionsMismatch(project)&&<p className="render-editor-warning" role="status">{t('Front and back dimensions differ. Matching canvases keep the jersey aligned; the viewer never crops the image.')}</p>}
   </div>
 </details>;
}
