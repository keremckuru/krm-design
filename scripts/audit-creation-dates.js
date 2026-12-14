import { DatabaseSync } from 'node:sqlite';
import { resolve } from 'node:path';

const files = process.argv.slice(2);
if (!files.length) {
  console.error('Usage: node scripts/audit-creation-dates.js <current SQLite snapshot> [older SQLite snapshots...]');
  process.exit(1);
}

const timestamp = value => typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value) &&
  Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;

const read = file => {
  const db = new DatabaseSync(resolve(file), {readOnly:true});
  try {
    const projects = db.prepare('SELECT slug,data FROM projects').all().map(row=>({...row, data:JSON.parse(row.data)}));
    const revisions = db.prepare('SELECT slug,data FROM revisions').all().map(row=>({...row, data:JSON.parse(row.data)}));
    return {projects,revisions};
  } finally { db.close(); }
};

const [current, ...previous] = files.map(read);
const counts = {preserved:0, unknown:0, reviewable:0};
const entries = [];
for (const project of current.projects) {
  if (timestamp(project.data.createdAt)) { counts.preserved++; continue; }
  const observations = [];
  for (const [index, archive] of [current,...previous].entries()) {
    const source = index===0 ? 'current snapshot' : 'older snapshot '+index;
    for (const [kind,rows] of [['project payload',archive.projects],['revision payload',archive.revisions]]) {
      const values = new Set(rows.filter(row=>row.slug===project.slug).map(row=>timestamp(row.data.createdAt)).filter(Boolean));
      for (const value of values) observations.push({source,kind,value});
    }
  }
  // A historical payload is evidence to review, not proof of provenance. The
  // script never treats revision.created, updated, git or filesystem dates as creation.
  const values = new Set(observations.map(item=>item.value));
  counts[observations.length ? 'reviewable' : 'unknown']++;
  entries.push({slug:project.slug, proposed:null, observations,
    confidence:values.size>1 ? 'conflicting evidence' : values.size ? 'explicit historical value; provenance requires owner verification' : 'none'});
}
console.log(JSON.stringify({mode:'dry-run only', counts, entries}, null, 2));
