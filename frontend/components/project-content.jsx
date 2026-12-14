import {T} from './preferences';
import {ProjectInspiration,ProjectPalette} from './project-inspiration';
export default function ProjectContent({project}){
 const blocks=project.contentBlocks||[];
 return <><ProjectPalette palette={project.palette}/>{blocks.length>0&&<div className="project-editorial-content"><ProjectInspiration entries={blocks.map((block,index)=>({block,index}))} title={project.title} palette={project.palette}/></div>}
 {project.instagramUrl&&<section className="project-instagram"><span className="eyebrow">{project.title}</span><a href={project.instagramUrl} target="_blank" rel="noopener noreferrer"><T>View on Instagram</T> ↗</a></section>}</>;
}
