import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { business } from './orders.mjs';
import { migrate, apply } from './global.mjs';
import { cache, enqueue, drain } from './outbox.mjs';

const base = migrate(business('v3:personal', 'Shop', 'Services', 'NGN', 'UTC', 'en-US'));
const sale = {
  key: base.key, id: 'offline-1', confirmed: true, rev: base.rev,
  expires: Date.now() + 60000, date: '2026-12-14', kind: 'Order',
  customer: 'Sarah', description: 'dress', value: '15000', deposit: '5000',
  currency: 'NGN', costs: [],
};

test('lost response and stale receipt keep the offline sale until acknowledged', async () => {
  const scope = 'replay';
  const local = await enqueue(scope, base, sale);
  let remote = base;
  await assert.rejects(drain(scope, d => {
    remote = apply(remote, d);
    throw Error('response lost');
  }), /response lost/);
  await assert.rejects(drain(scope, () => ({ book: base })), { status: 409 });
  assert.deepEqual(await cache(scope), { book: local, queue: [sale] });
  await drain(scope, d => {
    assert.deepEqual(d, sale);
    assert.equal(apply(remote, d), remote);
    return { book: remote };
  });
  assert.deepEqual(await cache(scope), { book: remote, queue: [] });
});
