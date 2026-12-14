'use client';
import {useEffect, useRef, useState} from 'react';

const number = value => value == null ? 'Unavailable' : value.toLocaleString();
function bytes(value) {
  if (value == null) return 'Unavailable';
  if (value < 1024) return number(value) + ' B';
  const unit = Math.min(4, Math.floor(Math.log(value)/Math.log(1024)));
  return (value/1024**unit).toLocaleString(undefined, {maximumFractionDigits: 2}) + ' ' + ['B','KiB','MiB','GiB','TiB'][unit];
}
async function read(path) {
  const response = await fetch('/api/admin/' + path, {cache:'no-store'});
  if (!response.ok) throw new Error(response.status===413 ? 'Snapshot limit exceeded. No partial findings are shown.' : 'Unable to load this report.');
  return response.json();
}

export function ProviderUsage() {
  const [result, setResult] = useState(null), [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const lock = useRef(false);
  async function load(refresh) {
    if (lock.current) return;
    lock.current = true;
    setLoading(true); setError('');
    try { setResult(await read('provider-usage' + (refresh ? '?refresh=1' : ''))); }
    catch (error) { setError(error.message); }
    finally { lock.current = false; setLoading(false); }
  }
  useEffect(()=>{load(false);}, []);
  return <section className="admin-report">
    <h2>Provider usage</h2>
    <p className="admin-hint">Separate from application estimates. Refresh is manual and cached for at least five minutes after success. No verified R2 quota or charges are displayed.</p>
    <button disabled={loading} onClick={()=>load(true)}>{loading ? 'Loading provider snapshot…' : 'Refresh provider usage'}</button>
    {error&&<p role="alert">{error}{result ? ' Showing the last displayed snapshot.' : ''}</p>}
    {result&&[['turso','Turso'],['r2','Cloudflare R2']].map(([key,label])=>{
      const report = result[key];
      return <section key={key}><h3>{label} · {report.status}</h3>
        {report.reason&&<p role="status">{report.reason}</p>}
        {report.lastSuccess&&<p className="admin-hint">Last success: {new Date(report.lastSuccess).toLocaleString()}. {report.window}{report.storageAt ? ' Storage sample: '+new Date(report.storageAt).toLocaleString()+'.' : ''} {report.note}</p>}
        {report.metrics&&<ul className="advanced-admin-list">{report.metrics.map(metric=><li key={metric.label+metric.scope}>
          <div><strong>{metric.label}</strong><small>{metric.scope}</small></div>
          <div>{metric.unit==='bytes' ? bytes(metric.value) : number(metric.value)+' '+metric.unit}
            {metric.warning?.limit ? <><small>{metric.warning.percent.toFixed(1)}% · {metric.warning.level} · {metric.limitSource}</small><small>{metric.unit==='bytes' ? bytes(metric.warning.limit) : number(metric.warning.limit)} limit · {metric.unit==='bytes' ? bytes(Math.max(0,metric.warning.limit-metric.value)) : number(Math.max(0,metric.warning.limit-metric.value))} remaining</small><progress aria-label={metric.label+' utilization'} max="100" value={Math.min(metric.warning.percent,100)}/></> : <small>{metric.allowance ? `${metric.limitSource}: ${metric.unit==='bytes' ? bytes(metric.allowance) : number(metric.allowance)} · Utilization unavailable` : 'Comparable limit unavailable'}</small>}
          </div>
        </li>)}</ul>}
      </section>;
    })}
  </section>;
}

export function MediaInspection() {
  const [data, setData] = useState(null), [error, setError] = useState('');
  const [page, setPage] = useState(1), [category, setCategory] = useState('');
  const [loading, setLoading] = useState(false);
  const lock = useRef(false);
  async function load(nextPage, nextCategory) {
    if (lock.current) return;
    lock.current = true; setLoading(true); setError('');
    try {
      const next = await read('archive/media?' + new URLSearchParams({page:nextPage, category:nextCategory}));
      setData(next); setPage(nextPage); setCategory(nextCategory);
    } catch (error) { setError(error.message); }
    finally { lock.current = false; setLoading(false); }
  }
  return <section className="admin-report">
    <h2>Media integrity inspection</h2>
    <p className="admin-hint">Read-only ledger and reference check, not a physical object inventory. No candidates are certified safe to delete. Categories overlap. Reservations are not confirmed storage.</p>
    <button disabled={loading} onClick={()=>load(1,category)}>{loading ? 'Reading snapshot…' : 'Inspect media references'}</button>
    {error&&<p role="alert">{error}</p>}
    {data&&<>
      <p>Snapshot {new Date(data.updated).toLocaleString()} · {data.count} matching objects</p>
      <dl className="inspection-totals">{Object.entries(data.totals).map(([label,total])=><div key={label}><dt>{label}</dt><dd>{total.objects} · {bytes(total.bytes)} known</dd></div>)}</dl>
      <label>Category <select disabled={loading} value={category} onChange={event=>load(1,event.target.value)}>
        <option value="">All objects</option>{Object.keys(data.totals).map(flag=><option key={flag}>{flag}</option>)}
      </select></label>
      <ul className="advanced-admin-list">{data.rows.map(item=><li key={item.key}><div><strong>{item.key}</strong>
        <small>{item.flags.join(' · ')}</small>
        {item.referenceCount>0&&<details><summary>{item.referenceCount} project references</summary><small>{item.references.join(', ')}{item.referenceCount>item.references.length ? ' …' : ''}</small></details>}</div>
        <span>{bytes(item.bytes)}</span></li>)}</ul>
      <button disabled={loading||page===1} onClick={()=>load(page-1,category)}>Previous</button>{' '}
      <button disabled={loading||page*50>=data.count} onClick={()=>load(page+1,category)}>Next</button>
      <details><summary>Pending or uncertain reservations · {data.reservations.count} · {bytes(data.reservations.bytes)}</summary>
        <ul className="advanced-admin-list">{data.reservations.examples.map(row=><li key={row.id}><span>{row.id}</span><span>{bytes(row.size)} · {new Date(row.created).toLocaleString()}</span></li>)}</ul>
        {data.reservations.count>50&&<small>First 50 shown; total includes every recorded reservation.</small>}
      </details>
      <p className="admin-hint">Physical presence/discrepancies are unavailable here: no bucket list or per-object requests were made. Use the existing independently verified inventory workflow for physical checks.</p>
    </>}
  </section>;
}
