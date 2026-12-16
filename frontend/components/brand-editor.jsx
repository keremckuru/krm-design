'use client';
import {useId} from 'react';
import {Plus,X} from 'lucide-react';
import {brandIdentityError,projectBrandIdentity,MAX_BRAND_LENGTH,MAX_COLLABORATIONS} from '../lib/brand-identity';
import {useAdminPreferences} from './admin-language';

export default function BrandEditor({project,onChange}){
  const {t}=useAdminPreferences(),id=useId();
  const identity=project.brandIdentity||projectBrandIdentity(project);
  const collaborations=identity.collaborations.length?identity.collaborations:[''];
  const issue=project.brandIdentity?brandIdentityError(identity):'';
  const change=(primary,values)=>onChange({primary,collaborations:values});
  return <div className="brand-editor wide">
    <label htmlFor={id+'-primary'}>{t('Primary brand')}
      <input id={id+'-primary'} list="brand-suggestions" maxLength={MAX_BRAND_LENGTH}
        value={identity.primary} onChange={e=>change(e.target.value,identity.collaborations)} placeholder="adidas" aria-describedby={issue?id+'-error':undefined}/>
    </label>
    <div className="brand-editor-collaborations">
      <label htmlFor={id+'-collab-0'}>{t('Collaboration brands (optional)')}</label>
      {collaborations.map((value,index)=><div className="brand-editor-row" key={index}>
        <input id={id+'-collab-'+index} aria-label={index?t('Collaboration brands (optional)')+' '+(index+1):undefined}
          list="brand-suggestions" maxLength={MAX_BRAND_LENGTH} value={value} placeholder="Acne Studios"
          aria-describedby={issue?id+'-error':undefined}
          onChange={e=>change(identity.primary,collaborations.map((name,i)=>i===index?e.target.value:name))}/>
        <button type="button" className="brand-editor-remove" disabled={!value&&collaborations.length===1} data-empty={!value&&collaborations.length===1} aria-label={t('Remove collaboration brand')+' '+(index+1)}
          onClick={()=>change(identity.primary,collaborations.filter((_,i)=>i!==index))}><X size={16} aria-hidden="true"/></button>
      </div>)}
      <button className="brand-editor-add" type="button" disabled={collaborations.length>=MAX_COLLABORATIONS||!collaborations.every(value=>value.trim())} onClick={()=>change(identity.primary,[...collaborations,''])}><Plus size={14} aria-hidden="true"/>{t('Add collaboration')}</button>
    </div>
    {issue&&<p role="alert" id={id+'-error'} className="brand-editor-error">{t(issue)}</p>}
  </div>;
}
