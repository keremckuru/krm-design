import {usageWarning} from './archive-statistics.js';

const minute = 60000;
const missing = 'Unavailable from this provider response';
const numeric = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
const slug = value => /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,100}$/.test(value || '');
const token = value => typeof value === 'string' && /^[\x21-\x7e]{16,4096}$/.test(value);

export function providerConfiguration(env) {
  return {
    turso: {enabled: env.TURSO_USAGE_ENABLED === 'true', token: env.TURSO_USAGE_TOKEN,
      organization: env.TURSO_USAGE_ORGANIZATION, database: env.TURSO_USAGE_DATABASE},
    r2: {enabled: env.R2_USAGE_ENABLED === 'true', token: env.R2_USAGE_TOKEN,
      account: env.R2_USAGE_ACCOUNT_ID, bucket: env.R2_USAGE_BUCKET,
      target: numeric(Number(env.R2_USAGE_STORAGE_TARGET_BYTES)) || null},
  };
}

const r2Query = `query BucketUsage($account: string!, $bucket: string!, $from: Time!, $to: Time!) {
  viewer { accounts(filter:{accountTag:$account}) {
    storage:r2StorageAdaptiveGroups(limit:1,orderBy:[datetime_DESC],
      filter:{bucketName:$bucket,datetime_geq:$from,datetime_leq:$to}) {
      max { payloadSize metadataSize objectCount } dimensions { datetime }
    }
    operations:r2OperationsAdaptiveGroups(limit:100,
      filter:{bucketName:$bucket,datetime_geq:$from,datetime_leq:$to}) {
      sum { requests } dimensions { actionType }
    }
  }}
}`;

class ProviderError extends Error {
  constructor(kind, retryAfter = 0) { super(kind); this.kind = kind; this.retryAfter = retryAfter; }
}

async function limitedJson(response) {
  const reader = response.body?.getReader();
  if (!reader) throw new ProviderError('invalid response');
  const chunks = [];
  let bytes = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 2000000) throw new ProviderError('response too large');
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } finally { await reader.cancel().catch(()=>{}); }
}

export function createProviderUsage({config = {}, fetcher = fetch, clock = Date.now, thresholds} = {}) {
  const states = {turso: {}, r2: {}};
  async function request(url, credential, body) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetcher(url, {
        method: body ? 'POST' : 'GET', redirect: 'error',
        headers: {Authorization: 'Bearer ' + credential, Accept: 'application/json',
          ...(body ? {'Content-Type': 'application/json'} : {})},
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(4500),
      });
      if (response.ok) return limitedJson(response);
      await response.body?.cancel().catch(()=>{});
      if (response.status === 429) {
        const raw = response.headers.get('retry-after');
        const delay = raw && /^\d+$/.test(raw) ? Number(raw)*1000 : Date.parse(raw)-clock();
        throw new ProviderError('rate limited', Math.max(minute, Number.isFinite(delay) ? delay : minute));
      }
      if (response.status === 401 || response.status === 403) throw new ProviderError('access unavailable');
      if (attempt === 0 && [502, 503, 504].includes(response.status)) continue;
      throw new ProviderError('provider unavailable');
    }
  }

  async function turso(settings) {
    const base = 'https://api.turso.tech/v1/organizations/' + encodeURIComponent(settings.organization);
    const jobs = [request(base+'/usage', settings.token)];
    if (settings.database) jobs.push(request(base+'/databases/'+encodeURIComponent(settings.database)+'/usage', settings.token));
    const [organizationResult, databaseResult] = await Promise.allSettled(jobs);
    const org = organizationResult.value?.organization;
    const organizationAvailable = Array.isArray(org?.databases);
    const fields = [['rows_read','Rows read','rows'], ['rows_written','Rows written','rows'], ['storage_bytes','Storage','bytes']];
    const database = databaseResult?.status === 'fulfilled' ? databaseResult.value?.database?.total : null;
    if (!organizationAvailable && !fields.some(([key])=>numeric(database?.[key])!==null)) {
      throw organizationResult.reason || new ProviderError('invalid response');
    }
    const metrics = [];
    for (const [key,label,unit] of fields) {
      const parts = organizationAvailable ? org.databases.map(db => numeric(db?.total?.[key])) : [];
      const usage = parts.length && parts.every(value => value !== null) ? numeric(parts.reduce((a,b)=>a+b,0)) : null;
      const allowance = organizationAvailable ? numeric(org.usage?.[key]) : null;
      metrics.push({label, unit, value: usage, scope: 'Organization · sum of database totals',
        ...(allowance>0 ? {allowance, limitSource:'Provider-reported organization plan allowance'} : {}),
        ...(usage!==null && allowance>0 ? {warning: usageWarning(usage, allowance, thresholds)} : {})});
      if (settings.database) metrics.push({label, unit, value: numeric(database?.[key]), scope: 'Selected database · provider default window'});
    }
    return {window:'Organization current billing cycle; exact dates not exposed here.', metrics,
      note: !organizationAvailable ? 'Organization usage unavailable.' : settings.database && !database ? 'Individual database metrics unavailable.' : null,
      retryAfter: Math.max(organizationResult.reason?.retryAfter || 0, databaseResult?.reason?.retryAfter || 0)};
  }

  async function r2(settings) {
    const now = new Date(clock());
    const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
    const to = now.toISOString();
    const result = await request('https://api.cloudflare.com/client/v4/graphql', settings.token,
      {query:r2Query,variables:{account:settings.account,bucket:settings.bucket,from,to}});
    const account = result?.data?.viewer?.accounts?.[0];
    if (result?.errors?.length || !Array.isArray(account?.storage) || !Array.isArray(account?.operations)) throw new ProviderError('analytics unavailable');
    const sample = account.storage[0];
    const timestamp = sample?.dimensions?.datetime;
    const storageAt = typeof timestamp === 'string' && Number.isFinite(Date.parse(timestamp)) ? new Date(timestamp).toISOString() : null;
    const payload = storageAt ? numeric(sample?.max?.payloadSize) : null;
    const requests = account.operations.map(row => numeric(row?.sum?.requests));
    const operations = requests.length && requests.length < 100 && requests.every(value=>value!==null)
      ? numeric(requests.reduce((a,b)=>a+b,0)) : null;
    return {window:`${from} to ${to} · UTC month to date, not an invoice`, storageAt,
      note:'Adaptive analytics can be sampled or delayed. Latest storage sample is not storage-time billing.',
      metrics:[
        {label:'Stored object payload',scope:'Selected R2 bucket · latest sample',unit:'bytes',value:payload,
          ...(payload!==null && settings.target ? {warning:usageWarning(payload,settings.target,thresholds),limitSource:'Owner-configured bucket payload target (not a provider quota)'} : {})},
        {label:'Stored metadata',scope:'Selected R2 bucket · latest sample',unit:'bytes',value:storageAt ? numeric(sample?.max?.metadataSize) : null},
        {label:'Objects',scope:'Selected R2 bucket · latest sample',unit:'objects',value:storageAt ? numeric(sample?.max?.objectCount) : null},
        {label:'Operations',scope:'Selected R2 bucket · reported request sum',unit:'requests',value:operations},
      ]};
  }

  async function get(key, refresh) {
    const settings = config[key];
    if (!settings?.enabled) return {status:'disabled'};
    const valid = token(settings.token) && (key === 'turso'
      ? slug(settings.organization) && (!settings.database || slug(settings.database))
      : /^[a-f0-9]{32}$/i.test(settings.account || '') && /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(settings.bucket || ''));
    if (!valid) return {status:'unconfigured'};
    const state = states[key];
    if (refresh && clock() >= (state.next ?? 0) && !state.pending) {
      state.next = clock() + minute;
      state.pending = (key === 'turso' ? turso : r2)(settings).then(({retryAfter, ...value}) => {
        const available = value.metrics.some(metric => metric.value !== null);
        if (available || !state.data) state.data = {...value, lastSuccess:available ? new Date(clock()).toISOString() : null};
        state.reason = available ? null : missing;
        state.retained = !available && Boolean(state.data.lastSuccess);
        state.next = clock() + Math.max(5*minute, retryAfter || 0);
      }).catch(error => {
        state.reason = error instanceof ProviderError ? error.kind : error?.name === 'TimeoutError' ? 'timed out' : 'request failed';
        state.next = clock() + (error?.retryAfter || minute);
      }).finally(() => { state.pending = null; });
    }
    if (state.pending) await state.pending;
    if (!state.data) return {status:state.reason ? 'error' : 'unavailable', reason:state.reason};
    if (!state.data.lastSuccess && state.reason && state.reason !== missing) return {status:'error', reason:state.reason};
    const stale = state.retained || clock() - Date.parse(state.data.lastSuccess) >= 15*minute || Boolean(state.data.lastSuccess && state.reason && state.reason!==missing);
    return {...state.data, status:stale ? 'stale' : state.reason ? 'unavailable' : 'available', reason:state.reason};
  }

  return async refresh => Object.fromEntries(await Promise.all(['turso','r2'].map(async key => [key, await get(key, refresh)])));
}
