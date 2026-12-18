import test from 'node:test';
import assert from 'node:assert/strict';
import { remoteDatabase, DatabaseUnavailable } from '../src/database-adapter.js';

test('timed-out queue entry does not release a running transaction', async () => {
  let unblock;
  const gate = new Promise(resolve => { unblock = resolve; });
  let started = 0;
  const db = remoteDatabase({
    async transaction() {
      started++;
      return { async commit() {}, async rollback() {}, close() {} };
    },
    close() {},
  });
  const first = db.transaction(() => gate);
  try {
    await assert.rejects(db.transaction(() => assert.fail('expired operation ran')), DatabaseUnavailable);
    assert.equal(started, 1);
    const next = db.transaction(() => 'next');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(started, 1);
    unblock();
    await first;
    assert.equal(await next, 'next');
    assert.equal(started, 2);
  } finally {
    unblock();
    await first;
    db.close();
  }
});
