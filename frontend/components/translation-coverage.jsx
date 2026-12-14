'use client';
import {useMemo, useState} from 'react';
import {languageCodes, projectCoverage} from '../lib/translation-coverage';
import {locales} from '../lib/locale-registry';

export default function TranslationCoverage({projects, onChoose}) {
  const [language, setLanguage] = useState('tr');
  const [status, setStatus] = useState('all');
  const [missingOnly, setMissingOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(40);
  const rows = useMemo(() => projects.map(project => ({
    project, languages: Object.fromEntries(languageCodes.map(code => [code, projectCoverage(project, code)])),
  })), [projects]);
  const coverage = code => rows.reduce(([complete, total], row) => {
    const result = row.languages[code];
    return [complete + result.total - result.missing.length, total + result.total];
  }, [0, 0]);
  const [complete, total] = languageCodes.filter(code => code !== 'en').map(coverage)
    .reduce(([done, all], [d, a]) => [done + d, all + a], [0, 0]);
  const results = rows.filter(({project, languages}) =>
    (status === 'all' || project.published === (status === 'published')) &&
    (!missingOnly || languages[language].missing.length) &&
    (project.title + ' ' + project.slug).toLowerCase().includes(query.toLowerCase()));
  return <section className="archive-statistics">
    <h1>Translation coverage</h1>
    <p>{complete.toLocaleString()} / {total.toLocaleString()} fields covered across non-source locales.</p>
    <p className="admin-hint">Coverage checks the dictionary for localized descriptions. Project titles and Additional Content headings/descriptions currently render authored text directly; they are reported as source-only in other languages. English is the source slot. Source fallback is valid but not counted as translation. Archived per-project language values are reported separately where present; the current public renderer does not use them. Proper names in metadata, categories, palette values and image alt text are excluded.</p>
    <div className="statistics-filters translation-filters">
      <label>Language<select value={language} onChange={e=>{setLanguage(e.target.value);setLimit(40);}}>{locales.map(([code, name])=><option key={code} value={code}>{name} · {coverage(code).join('/')}</option>)}</select></label>
      <label>Status<select value={status} onChange={e=>{setStatus(e.target.value);setLimit(40);}}><option value="all">All projects</option><option value="published">Published</option><option value="draft">Draft</option></select></label>
      <label>Find project<input value={query} onChange={e=>{setQuery(e.target.value);setLimit(40);}}/></label>
      <label><input type="checkbox" checked={missingOnly} onChange={e=>{setMissingOnly(e.target.checked);setLimit(40);}}/> Missing only</label>
    </div>
    <p>{results.length} matching projects</p>
    <ul className="advanced-admin-list">{results.slice(0, limit).map(({project, languages})=>{
      const result = languages[language];
      return <li key={project.slug}><div><strong>{project.title}</strong><small>{result.total-result.missing.length}/{result.total} · {result.missing.length ? result.missing.join(', ') : 'Complete'}{result.archived ? ` · ${result.archived} archived values not rendered` : ''}</small></div><button onClick={()=>onChoose(project)}>Edit project</button></li>;
    })}</ul>
    {results.length>limit&&<button onClick={()=>setLimit(limit+40)}>Show more</button>}
  </section>;
}
