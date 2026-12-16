import test from 'node:test';
import assert from 'node:assert/strict';
import { correctPayment } from './correction.mjs';

const jobs = ['Braids', 'Wig install', 'Locs'].map((description, c) =>
  ({ id: `job${c}`, c, description, due: c === 2 ? 0 : 30000, currency: 'NGN' }));
const draft = { text: 'Adanna paid 10k', customer: 'Adanna', order: 'job0', c: 0,
  value: '10000', currency: 'NGN', confirmed: true, explicit: true, allocations: { job0: '10000' } };
const revise = (replyText, d = draft) => correctPayment({ ...d, replyText }, jobs,
  c => ['Adanna', 'Bisi', 'Ada'][c], { 1: ['Bee'], 2: ['Braids'] });

test('a settled customer or alias must not match another client by substring or service', () => {
  for (const text of ['Ada', 'Braids']) {
    const r = revise(text);
    assert.equal(r.order, undefined, text);
    assert.equal(r.customer, undefined);
    assert.equal(r.confirmed, false);
    assert.deepEqual(r.allocations, {});
  }
});

test('correcting just the amount keeps the right service; contradictions stay unresolved', () => {
  const d = revise('Bisi');
  for (const text of ['No be 10k, na 12.5k!', '12,500 not 10k', 'No, make it 12.5k!!']) {
    const r = revise(text, d);
    assert.deepEqual([r.order, r.value, r.confirmed], ['job1', '12500', false], text);
  }
  for (const text of ['not 10k', '12k not 10k not 12k', 'No be Bisi 10k, na Bee 12k']) {
    const r = revise(text, d);
    assert.deepEqual([r.order, r.value], [undefined, ''], text);
  }
});


test('frustrated stylist replaces both payer and amount without carrying allocations', () => {
  const before = structuredClone([jobs, draft]);
  for (const text of ['Not Adanna, Bisi paid 15k!!', 'No, na Bee pay 15k, no be Adanna!', 'Bisi, 15,000 not Adanna']) {
    const r = revise(text);
    assert.deepEqual([r.customer, r.order, r.value], ['Bisi', 'job1', '15000'], text);
    assert.deepEqual([r.confirmed, r.explicit, r.allocations], [false, false, {}]);
  }
  assert.deepEqual([jobs, draft], before);
});
