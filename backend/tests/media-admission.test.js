import test from 'node:test';
import assert from 'node:assert/strict';
import {createMediaAdmission, mediaWeight} from '../src/media-admission.js';

test('classifies only memory-heavy HTTP routes', () => {
  assert.equal(mediaWeight('GET', '/api/media/test.webp'), 1);
  assert.equal(mediaWeight('HEAD', '/api/media/test.webp'), 1);
  for (const p of ['/api/media/test.original','/api/transfers/download','/api/admin/archive/export','/api/admin/archive/media']) assert.equal(mediaWeight('GET', p), 2);
  for (const p of ['/api/upload','/api/transfers/upload']) assert.equal(mediaWeight('POST', p), 2);
  assert.equal(mediaWeight('GET', '/api/catalog'), 0);
  assert.equal(mediaWeight('OPTIONS', '/api/transfers/upload'), 0);
});
test('bounds active media, queues fairly and releases exactly once', async () => {
  const gate = createMediaAdmission();
  const a = await gate.acquire(1), b = await gate.acquire(1);
  const exclusive = gate.acquire(2), later = gate.acquire(1);
  assert.deepEqual(gate.snapshot(), {used:2,waiting:2,rejected:0});
  a(); a(); assert.equal(gate.snapshot().used, 1);
  b(); const c = await exclusive; assert.equal(gate.snapshot().used, 2);
  c(); const d = await later; d(); assert.equal(gate.snapshot().used, 0);
});
test('rejects excess queue and expires waiting work', async () => {
  const gate = createMediaAdmission({maxWaiting:1,waitMs:15});
  const a = await gate.acquire(2), queued = gate.acquire(1);
  assert.equal(await gate.acquire(1), null);
  assert.equal(await queued, null);
  assert.deepEqual(gate.snapshot(), {used:2,waiting:0,rejected:2});
  a();
});
test('disconnect cancels queued work without consuming a permit', async () => {
  const gate = createMediaAdmission(); const a = await gate.acquire(2);
  const controller = new AbortController(); const queued = gate.acquire(1,controller.signal);
  controller.abort(); assert.equal(await queued,null); a();
  assert.equal(await gate.acquire(1,controller.signal),null);
  assert.deepEqual(gate.snapshot(), {used:0,waiting:0,rejected:0});
});
