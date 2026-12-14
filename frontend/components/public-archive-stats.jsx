'use client';
import {usePreferences} from './preferences';
import {archiveCounts} from '@/lib/public-archive';
export default function PublicArchiveStats({projects}){const {t,locale}=usePreferences(),counts=archiveCounts(projects);return <dl className="public-archive-stats">{[['projects','Published projects'],['country','Countries'],['team','Teams'],['brand','Brands']].map(([key,label])=><div key={key}><dt>{t(label)}</dt><dd>{counts[key].toLocaleString(locale)}</dd></div>)}</dl>;}
