import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { apply, migrate, view } from './global.mjs';
import { business } from './orders.mjs';
import { reminder } from './inbox.mjs';
import { checkReminder } from './reminder-check.mjs';

const file = new URL('./Reminder.tsx', import.meta.url);
const hook = registerHooks({ load(url, context, next) {
  if (url !== file.href) return next(url, context);
  const { code } = transformSync(readFileSync(file, 'utf8'), {loader:'tsx', jsx:'automatic'});
  return {format:'module', source:code, shortCircuit:true};
}});
const { Reminder } = await import(file.href);
hook.deregister();
const order = { id:'brief', confirmed:true, key:'studio', rev:0, expires:Date.now()+60000,
  date:'2026-12-14', currency:'USD', kind:'Order', description:'logo', customer:'Ari', value:'1250' };
const book = apply(migrate(business('studio','Studio','Services','USD','America/New_York','en-US')), order);
book.accepted.push('JPY');
const o = view(book).jobs[0];
const draft = {book, fresh:book, id:o.id, text:reminder(book,o.id,'Firm'), tone:'Firm', channel:'wa', phone:'+1 212 555 0123'};
const render = s => renderToStaticMarkup(createElement(Reminder, {s, o}));

test('corrected currency and minor units agree in the review header and refreshed draft', () => {
  const fresh = apply(book, {...order, id:'fix', rev:book.rev, kind:'Correct', target:view(book).active[0].id,
    reason:'quoted in yen', currency:'JPY', value:'10500'});
  let refreshed;
  assert.equal(checkReminder({...draft, fresh}, assert.fail, text => { refreshed = text; }), null);
  assert.match(refreshed, /JPY 10,500/);
  assert.match(render(fresh), /Current balance: JPY 10,500/);
});

test('pasting a long number must not silently truncate it to a valid different recipient', () => {
  const phone = '+1  2  3  4  5  6  7  8  9  0  1  2  3  4  5  6';
  const limit = render(book).match(/<input[^>]*maxlength="(\d+)"/i)?.[1];
  assert.throws(() => checkReminder({...draft, phone:phone.slice(0,limit)}, () => true), /international/);
});

test('invalid WhatsApp destination is rejected before approving any edited amount', () => {
  assert.throws(() => checkReminder({...draft, phone:'', text:draft.text+' Please pay $500.'}, assert.fail), /international/);
});
