import { createHash } from 'node:crypto';
import { heroDay, heroTimeZone } from './hero-calendar.js';
const previousDay = day => new Date(Date.parse(day+'T00:00:00Z')-86400000).toISOString().slice(0,10);
const validCover = cover => typeof cover==='string' && /^\/(images\/[a-zA-Z0-9_-]+\.(webp|png|jpg)|api\/media\/[a-f0-9-]+\.webp)$/.test(cover);

// Date/slug hashing is independent of portfolio positions and process-local randomness.
export function dailyHeroCandidate(candidates,day,previousSlug) {
  const pool=candidates.length>1?candidates.filter(p=>p.slug!==previousSlug):candidates;
  return pool.map(p=>({project:p,rank:createHash('sha256').update(day+'\0'+p.slug).digest('hex')}))
    .sort((a,b)=>a.rank.localeCompare(b.rank)||a.project.slug.localeCompare(b.project.slug))[0]?.project||null;
}

// A single existing meta row pins today's choice across replicas, requests and new uploads.
// The transaction also makes simultaneous first visits agree. No scheduler/schema migration.
export async function resolveHomepageHero(db, now=new Date()) {
  return db.transaction(async()=>{
    const settings=JSON.parse((await db.prepare('SELECT data FROM settings WHERE id=1').get()).data);
    const mode=settings.homepageHeroMode==='daily-random'?'daily-random':'manual';
    const day=heroDay(now);
    const rows=await db.prepare(`SELECT slug,json_extract(data,'$.title') AS title,json_extract(data,'$.images[0]') AS cover,
      json_extract(data,'$.featured') AS featured,json_extract(data,'$.homepage') AS homepage
      FROM projects WHERE published=1 AND deleted=0 AND
      (json_extract(data,'$.images[0]') LIKE '/images/%' OR EXISTS
        (SELECT 1 FROM media WHERE '/api/media/'||media.key=json_extract(projects.data,'$.images[0]')))
      ORDER BY position,slug`).all();
    const candidates=rows.filter(p=>validCover(p.cover));
    const preview=p=>p?{slug:p.slug,title:p.title,cover:p.cover}:null;
    if(mode==='manual') {
      const legacy=candidates.filter(p=>p.homepage!==0);
      const project=Object.hasOwn(settings,'homepageHero')?candidates.find(p=>p.slug===settings.homepageHero):legacy.find(p=>p.featured)||legacy[0];
      return {mode,day,timeZone:heroTimeZone,project:preview(project)};
    }
    const stored=await db.prepare("SELECT value FROM meta WHERE key='homepageDailyHero'").get();
    const last=stored?JSON.parse(stored.value):null;
    if(last?.day===day) {
      const pinned=candidates.find(p=>p.slug===last.slug);
      if(pinned)return {mode,day,timeZone:heroTimeZone,project:preview(pinned)};
    }
    const yesterday=last?.day===previousDay(day)?last.slug:last?.day===day?last.previousSlug:null;
    const project=dailyHeroCandidate(candidates,day,yesterday);
    const next={day,slug:project?.slug||null,previousSlug:yesterday};
    if(JSON.stringify(last)!==JSON.stringify(next))await db.prepare("INSERT INTO meta(key,value) VALUES('homepageDailyHero',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(JSON.stringify(next));
    return {mode,day,timeZone:heroTimeZone,project:preview(project)};
  });
}

// One-time, non-destructive adoption of the existing cover. Shared by both drivers.
export async function initializeHomepageHero(db) {
  return db.transaction(async () => {
    const row=await db.prepare('SELECT * FROM settings WHERE id=1').get();
    const data=JSON.parse(row.data);
    if (!Object.hasOwn(data,'homepageHero')) {
      const projects=await db.prepare('SELECT slug,data FROM projects WHERE published=1 AND deleted=0 ORDER BY position,slug').all();
      const eligible=projects.filter(p=>JSON.parse(p.data).homepage!==false);
      data.homepageHero=(eligible.find(p=>JSON.parse(p.data).featured)||eligible[0])?.slug||null;
      await db.prepare('UPDATE settings SET data=?,revision=revision+1 WHERE id=1').run(JSON.stringify(data));
    }
  });
}
