import test from 'node:test';
import assert from 'node:assert/strict';
import {validateRemoteSchema, DatabaseUnavailable} from '../src/database-adapter.js';
const tables=['project_identifiers','analytics_days','projects','media','project_media','revisions','settings','meta','users','sessions','inquiries','rate_limits','transfers','storage_objects','storage_reservations'];
function fake({missing,failed,marker,foreignKeys=1}={}) {
  const calls=[];
  return {calls,prepare(sql){calls.push(sql);return {async all(){if(failed&&sql.includes(failed))throw Error('private provider response');if(sql.includes('sqlite_master'))return tables.filter(t=>t!==missing).map(name=>({name}));return [];},async get(){if(sql.includes('foreign_keys'))return {foreign_keys:foreignKeys};if(marker&&sql.includes(marker))return undefined;return {value:'1'};}}}};
}
test('remote startup reports a missing table without writing data',async()=>{const db=fake({missing:'analytics_days'});await assert.rejects(validateRemoteSchema(db),e=>e instanceof DatabaseUnavailable&&e.startupStage==='missing-table:analytics_days');assert.ok(db.calls.every(sql=>/^(SELECT|PRAGMA)/.test(sql)));});
test('remote startup distinguishes failed schema inventory and read failures',async()=>{for(const [failed,stage] of [['sqlite_master','schema-inventory'],['FROM projects','table-read:projects']])await assert.rejects(validateRemoteSchema(fake({failed})),e=>e.startupStage===stage&&!e.message.includes('private'));});
test('remote startup preserves marker and foreign-key validation',async()=>{await validateRemoteSchema(fake());await assert.rejects(validateRemoteSchema(fake({marker:'cloudSchema'})),e=>e.startupStage==='cloud-schema-marker');await assert.rejects(validateRemoteSchema(fake({marker:'seeded'})),e=>e.startupStage==='seeded-marker');await assert.rejects(validateRemoteSchema(fake({foreignKeys:0})),e=>e.startupStage==='foreign-keys');});
