import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createInquiriesModule } from '../src/routes/inquiries.js';

test('only an admin can remove an individual inquiry, including safe retries', async t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec('CREATE TABLE inquiries(id TEXT PRIMARY KEY)');
  const target = randomUUID(), other = randomUUID();
  db.prepare('INSERT INTO inquiries VALUES (?), (?)').run(target, other);
  const admin = {};
  const auth = { async requireAdmin(req) { if (req !== admin) throw new Error('Unauthorized'); } };
  const { remove } = createInquiriesModule({ db, auth, json: (data, status) => Response.json(data, {status}) });

  await assert.rejects(remove({}, target), /Unauthorized/);
  assert.equal((await remove(admin, 'invalid')).status, 400);
  assert.deepEqual(await (await remove(admin, target)).json(), { ok: true, removed: true });
  assert.deepEqual(await (await remove(admin, target)).json(), { ok: true, removed: false });
  assert.deepEqual(db.prepare('SELECT id FROM inquiries').all().map(row => row.id), [other]);
});
