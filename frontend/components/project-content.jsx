import {T} from './preferences';
import {mediaImageUrl} from '@/lib/media';
export default function ProjectContent({project}){
 const blocks=project.contentBlocks||[];
 return <>{blocks.length>0&&<div className="project-editorial-content">{blocks.map((block,index)=><section className={'project-content-block content-count-'+Math.min(3,block.images.length)} key={index}>
 {(block.heading||block.description||block.category)&&<div className="content-block-copy">{block.category&&<p className="eyebrow"><T>{block.category}</T></p>}{block.heading&&<h2>{block.heading}</h2>}{block.description&&<p style={{whiteSpace:'pre-wrap'}}>{block.description}</p>}</div>}
 <div className="content-block-images">{block.images.map((image,i)=><figure key={image.src+'-'+i}><img src={mediaImageUrl(image.src,1200)} srcSet={`${mediaImageUrl(image.src,640)} 600w, ${mediaImageUrl(image.src,1200)} 1200w`} sizes="(max-width:768px) 92vw, 60vw" alt={image.decorative?'':image.alt||block.heading||project.title} loading="lazy" decoding="async"/></figure>)}</div></section>)}</div>}
 {project.instagramUrl&&<section className="project-instagram"><span className="eyebrow">{project.title}</span><a href={project.instagramUrl} target="_blank" rel="noopener noreferrer"><T>View on Instagram</T> ↗</a></section>}</>;
}
