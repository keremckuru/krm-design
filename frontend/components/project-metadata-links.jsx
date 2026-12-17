import {Fragment} from 'react';
import {T} from './preferences';
import Link from './site-link';
import {uppercaseBrandLabel} from '../lib/brand-identity';

function MetadataLink({item,brand=false}){
  if(!item)return null;
  const label=brand?uppercaseBrandLabel(item.label):item.translate?<T>{item.label}</T>:item.label;
  return item.href?<Link className="project-meta-link" href={item.href}>{label}</Link>:<span>{label}</span>;
}

export default function ProjectMetadataLinks({metadata}){
  return <>
    <MetadataLink item={metadata.team}/>
    <MetadataLink item={metadata.country}/>
    {metadata.brands.length>0&&<span className="project-meta-brands">
      {metadata.brands.map((item,index)=><Fragment key={item.label}>
        {index>0&&<span className="project-meta-brand-separator" aria-hidden="true"> × </span>}
        <MetadataLink item={item} brand/>
      </Fragment>)}
    </span>}
  </>;
}
