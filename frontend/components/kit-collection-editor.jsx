'use client';
import {useId} from 'react';
import {useAdminPreferences} from './admin-language';
import {kitCollectionOptions,kitRoles,kitRoleLabels,kitCollectionTitleLimit,validKitCollection} from '../lib/kit-collections';

export default function KitCollectionEditor({project,projects,trash,disabled,onChange}){
  const {t}=useAdminPreferences(),id=useId(),value=project.kitCollection;
  const groups=kitCollectionOptions(projects,project);
  const current=groups.find(group=>group.id===value?.id);
  const others=[...projects,...trash].filter(p=>p.slug!==project.slug&&validKitCollection(p.kitCollection)&&p.kitCollection.id===value?.id);
  const locked=others.length>0;
  const groupedOptions=groups.map(group=>{
    const teams=[...new Set(group.members.map(p=>p.team).filter(Boolean))];
    return <option key={group.id} value={group.id}>{group.title} · {teams.join(' / ')} ({group.members.length})</option>;
  });
  function select(next){
    if(!next){onChange(null);return;}
    if(next==='__new'){onChange({id:crypto.randomUUID(),title:'',role:''});return;}
    const choice=groups.find(group=>group.id===next);
    if(choice)onChange({id:choice.id,title:choice.title,role:''});
  }
  return <details className="editor-section wide kit-editor">
    <summary>{t('Kit collection')}{value?.title?<span className="kit-editor-summary"> — {value.title}</span>:null}</summary>
    <div className="kit-editor-fields">
      <label htmlFor={id}>{t('Collection')}<select id={id} aria-label={t('Collection')} disabled={disabled} value={value?.id||''} onChange={e=>select(e.target.value)}>
        <option value="">{t('No collection')}</option>
        {!current&&value?.id&&<option value={value.id}>{value.title||t('New collection')}</option>}
        {groupedOptions}
        <option value="__new">{t('Create new collection')}</option>
      </select></label>
      {value&&<>
        <label>{t('Collection name')}<input aria-label={t('Collection name')} value={value.title||''} maxLength={kitCollectionTitleLimit} readOnly={locked} disabled={disabled} onChange={e=>onChange({...value,title:e.target.value})}/></label>
        <label>{t('Kit type')}<select aria-label={t('Kit type')} value={value.role||''} disabled={disabled} onChange={e=>onChange({...value,role:e.target.value})}>
          <option value="">{t('Choose the kit type.')}</option>
          {kitRoles.map(role=><option key={role} value={role}>{t(kitRoleLabels[role])}</option>)}
        </select></label>
        {locked&&<small>{t('The name is shared by the collection. Choose another collection to change membership.')}</small>}
        <small>{t('Only published members appear together on the website.')}</small>
        {current?.members.some(p=>p.slug!==project.slug)&&<ul className="kit-editor-members">{current.members.filter(p=>p.slug!==project.slug).map(member=><li key={member.slug}><span>{t(kitRoleLabels[member.kitCollection.role])}</span><span>{member.title}</span><small>{t(member.published?'Published':'Draft')}</small></li>)}</ul>}
      </>}
    </div>
  </details>;
}
