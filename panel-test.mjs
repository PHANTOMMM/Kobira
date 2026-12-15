import test from 'node:test';
import assert from 'node:assert/strict';
import {understand} from './language.mjs';
import {normal,reconstruct} from './threads.mjs';
import {business} from './orders.mjs';
import {migrate} from './global.mjs';
const s=migrate(business('x','Test','Services','NGN','Africa/Lagos','en-NG')),day='2026-12-15';
s.accepted=['NGN','USD'];s.people=['Sarah','Ada'];
const before=structuredClone(s);
const chat=async text=>(await reconstruct(s,{name:'chat',text},day)).filter(r=>r.kind!=='Evidence').map(r=>[r.customer,r.currency,Number(r.value)]);
for(const [text,code,n] of [['Ada paid .5k','NGN',500],['Ada paid 0.5k','NGN',500],['Ada paid USD 2.5k','USD',2500]]){
 test('direct '+text,async()=>{const r=await understand(s,normal(text),day);assert.deepEqual([r.customer,r.currency,Number(r.value)],['Ada',code,n]);});
 test('chat '+text,async()=>assert.deepEqual(await chat(text),[['Ada',code,n]]));
}
const prefix='14/12/2026, 10:10 - Sarah: I sent 30k\n14/12/2026, 10:11 - Ada: I sent 20k\n14/12/2026, 10:12 - Sarah: ';
test('correction after interruption',async()=>assert.deepEqual(await chat(prefix+'Actually make it 35k'),[['Sarah','NGN',35000],['Ada','NGN',20000]]));
test('retraction after interruption',async()=>assert.deepEqual(await chat(prefix+'Ignore my last message, the transfer failed'),[['Ada','NGN',20000]]));
test('currency switch needs review',async()=>assert.deepEqual(await chat('Ada paid USD 20\nActually NGN 5000'),[]));
test('direct multiline correction cannot keep old amount',async()=>{await assert.rejects(understand(s,'Ada paid USD 20\nActually 2.5k',day),/review/i)});
test('same currency correction',async()=>assert.deepEqual(await chat('Ada paid USD 20\nActually 2.5k'),[['Ada','USD',2500]]));
test('no writes',()=>assert.deepEqual(s,before));
