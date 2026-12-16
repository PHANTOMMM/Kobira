import assert from 'node:assert/strict';
import test from 'node:test';
import { validateSuggestion } from './language.mjs';
import { business } from './orders.mjs';
import { migrate } from './global.mjs';

const state = migrate(business('j', 'Studio', 'Services', 'USD', 'UTC', 'en-US'));
state.people.push('Lou');
const before = structuredClone(state);
function suggest(text, wording, kind = 'Payment') {
  return validateSuggestion(state, text, '2026-12-15', {kind, wording, evidence: [text]});
}

test('an equivalent payment restatement still works', () => {
  const draft = suggest('Lou forwarded USD 150.', 'Lou paid USD 150');
  assert.equal(draft.customer, 'Lou');
  assert.equal(draft.value, '150');
});
for (const [reason, text, wording, kind] of [
  ['shortened customer', 'Louise forwarded USD 150', 'Lou paid USD 150'],
  ['promised money', 'Lou promised USD 150', 'Lou paid USD 150'],
  ['changed allocation', 'Lou forwarded USD 150 for prints', 'Lou paid USD 150 for frames'],
  ['dropped qualification', 'Lou forwarded USD 150 pending clearance', 'Lou paid USD 150'],
  ['invented deposit', 'Lou ordered prints for USD 500 and owes 150', 'Lou ordered prints for USD 500 and paid 150', 'Order'],
  ['changed item', 'Lou ordered framed prints for USD 500', 'Lou ordered prints for USD 500', 'Order'],
]) test(`reject ${reason} even with exact evidence and matching numbers`, () => {
  assert.throws(() => suggest(text, wording, kind), /Nothing saved/);
  assert.deepEqual(state, before);
});
