'use client';
import {usePreferences} from './preferences';
import {descriptionParagraphs} from '@/lib/editorial-description';
import './project-description.css';
// Emphasis is opt-in; neither first/last sentences nor paragraphs are inferred.
export default function ProjectDescription({text,lead=false,closing=false}) {
 const {t}=usePreferences(),paragraphs=descriptionParagraphs(t(text||''));
 return <div className="project-description-prose">{paragraphs.map((paragraph,index)=><p key={index} className={(lead&&index===0?'is-lead ':'')+(closing&&index===paragraphs.length-1?'is-closing':'')}>{paragraph}</p>)}</div>;
}
