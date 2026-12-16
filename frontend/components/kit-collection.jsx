import {T} from './preferences';
import {ArrowUpRight} from 'lucide-react';
import Link from './site-link';
import {Artwork} from './creative/shared';
import {kitRoleLabels} from '../lib/kit-collections';
import './kit-collection.css';

export default function KitCollection({collection,current}){
  if(!collection)return null;
  return <nav className="section-wrap kit-collection" aria-labelledby="kit-collection-title">
    <div className="kit-collection-heading">
      <span className="eyebrow"><T>Kit collection</T></span>
      <h2 id="kit-collection-title">{collection.title}</h2>
    </div>
    <ul className="kit-collection-members" data-count={collection.members.length}>
      {collection.members.map(member=>{
        const active=member.slug===current;
        const content=<><span className="kit-collection-image" aria-hidden="true"><Artwork project={member} previewOnly sizes="64px"/></span><span className="kit-collection-caption"><small><T>{kitRoleLabels[member.kitCollection.role]}</T>{active&&<> · <T>Current project</T></>}</small><strong>{member.title}</strong></span>{!active&&<ArrowUpRight aria-hidden="true" className="kit-collection-arrow" size={16} strokeWidth={1.5}/>}</>;
        return <li key={member.slug}>{active?<div className="kit-collection-item is-current" aria-current="page">{content}</div>:<Link className="kit-collection-item" href={'/projects/'+member.slug}>{content}</Link>}</li>;
      })}
    </ul>
  </nav>;
}
