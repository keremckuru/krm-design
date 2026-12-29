'use client';
import {usePreferences} from './preferences';
import {rightsCopy} from '../lib/acquisition-copy.js';
import {acquisitionHref} from '../lib/acquisition.js';
import './rights.css';

export default function RightsLink({state,slug}){
  const {locale}=usePreferences();
  const copy=rightsCopy(locale);
  return <div className="rights-strip">
    <div><strong>{copy[state]}</strong>{state==='available'&&<p>{copy.scope}</p>}</div>
    {state==='available'&&<a href={acquisitionHref(slug)}>{copy.inquire} ↗</a>}
  </div>;
}
