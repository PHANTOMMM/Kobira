import test from 'node:test';
import assert from 'node:assert/strict';
import { business } from './orders.mjs';
import { migrate, apply, view } from './global.mjs';
import { propose, reconcile } from './inbox.mjs';

const date = '2026-12-14';
const base = migrate(business('qa05', 'Test', 'Services', 'NGN', 'Africa/Lagos', 'en-NG'));
const op = { key: base.key, date, confirmed: true, expires: Date.now()+60000, currency: 'NGN' };
const s = apply(base, { ...op, id: 'job', rev: base.rev, kind: 'Order', customer: 'Ada', description: 'Dress', value: '50000', deposit: '0', costs: [] });
const scan = (lines, ref='TX-5', name='scan') => propose(s, { name, image:true, text:`From Ada\n${lines}\nRef: ${ref}\n${date}` }, date);

test('contradictory or unreadable scans stay evidence only', () => {
  for (const lines of ['Total NGN 20000\nTotal NGN 2000', 'Transfer NGN 2000\nTotal NGN 2000', 'Amount NGN 2000\nAmount USD 2000', 'Transfer NGN 2000\nRef: TX-6', 'Transfer NGN 2000\nStatus: Unsuccessful', 'Total NGN 20,00']) {
    const [row] = reconcile(s, [scan(lines)]);
    assert.equal(row.kind, 'Evidence', lines);
    assert.equal(row.skip, true);
    assert.equal(row.sources[0].name, 'scan');
  }
  assert.equal(scan('Total NGN 2,000\nTOTAL ₦2000.00').value, '2000.00');
});
