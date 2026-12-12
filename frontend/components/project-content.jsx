import {T} from './preferences';
import {mediaImageUrl} from '@/lib/media';
export default function ProjectContent({project}){
 const blocks=project.contentBlocks||[];
 return <>{blocks.length>0&&<div className="project-editorial-content">{blocks.map((block,index)=><details className="project-content-disclosure" key={index}>
 <summary>{block.images[0]&&<img className="content-disclosure-thumbnail" src={mediaImageUrl(block.images[0].src,640)} alt="" loading="lazy" decoding="async"/>}<span className="content-disclosure-label"><span className="eyebrow"><T>{block.category||'Additional content'}</T></span>{block.heading&&<strong>{block.heading}</strong>}</span><span className="content-disclosure-control" aria-hidden="true">+</span></summary>
 <div className="content-disclosure-body">{block.description&&<p className="content-disclosure-description">{block.description}</p>}<div className="content-disclosure-images">{block.images.map((image,i)=><figure key={image.src+'-'+i}><img src={mediaImageUrl(image.src,1200)} srcSet={`${mediaImageUrl(image.src,640)} 600w, ${mediaImageUrl(image.src,1200)} 1200w`} sizes="(max-width:600px) 90vw, 420px" alt={image.decorative?'':image.alt||block.heading||project.title} loading="lazy" decoding="async"/></figure>)}</div></div>
 </details>)}</div>}
 {project.instagramUrl&&<section className="project-instagram"><span className="eyebrow">{project.title}</span><a href={project.instagramUrl} target="_blank" rel="noopener noreferrer"><T>View on Instagram</T> ↗</a></section>}</>;
}
