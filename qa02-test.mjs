import test from 'node:test';
import assert from 'node:assert/strict';
import {business} from './orders.mjs';
import {migrate} from './global.mjs';
import {reconstruct} from './threads.mjs';

const s = migrate(business('x','Test','Services','NGN','Africa/Lagos','en-NG'));
s.people = ['Sarah','Ada'];
const before = structuredClone(s);
const group = '14/12/2026, 10:10 - Sarah: I sent 30k\n14/12/2026, 10:11 - Ada: I sent 20k';
async function payments(text) {
  const rows = await reconstruct(s,{name:'chat.txt',text},'2026-12-15');
  assert.deepEqual(s,before);
  return rows.filter(r=>r.kind==='Payment').map(r=>[r.customer,Number(r.value)]);
}
test('change it to targets the returning sender', async()=>{
  assert.deepEqual(await payments(group+'\n14/12/2026, 10:12 - Sarah: Change it to 35k'), [['Sarah',35000],['Ada',20000]]);
});
test('explicit last-message retraction can repeat the amount', async()=>{
  assert.deepEqual(await payments(group+'\n14/12/2026, 10:12 - Sarah: Ignore my last message, the 30k transfer failed'), [['Ada',20000]]);
});
for (const separator of ['. ', '; ', '\n']) {
  test(`correction stays with sender across ${JSON.stringify(separator)}`, async()=>{
    assert.deepEqual(await payments(group+separator+'Actually make it 25k'), [['Sarah',30000],['Ada',25000]]);
  });
  test(`retraction stays with sender across ${JSON.stringify(separator)}`, async()=>{
    assert.deepEqual(await payments(group+separator+'Ignore my last message'), [['Sarah',30000]]);
  });
}
for (const tail of ['14/12/2026, 10:12 - John: Actually 5k','15/12/2026, 10:12 - Sarah: Ignore my last message']) {
  test(tail, async()=>assert.deepEqual(await payments(group+'\n'+tail), [['Sarah',30000],['Ada',20000]]));
}
