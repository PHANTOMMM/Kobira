import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildSync } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { apply, migrate, preview, view } from './global.mjs';
import { business } from './orders.mjs';
import { checkReminder } from './reminder-check.mjs';

// Exercise the real TSX without writing a bundle or opening a network connection.
function components(entry) {
  const { outputFiles } = buildSync({ absWorkingDir: import.meta.dirname, entryPoints: [entry],
    bundle: true, write: false, platform: 'node', packages: 'external', jsx: 'automatic',
    define: { __KOBIRA_PUBLIC__: '""' } });
  const mod = { exports: {} };
  new Function('module', 'require', 'location', outputFiles[0].text)(mod, createRequire(import.meta.url), { origin: 'file://' });
  return mod.exports;
}
const render = (component, props) => renderToStaticMarkup(createElement(component, props));
const { Reminder, DiscountReview } = components('Reminder.tsx');
const shop = migrate(business('print', 'Maple Studio', 'Services', 'USD', 'Europe/Paris', 'fr-FR'));
shop.accepted.push('EUR', 'JPY');
const order = { id: 'print1', confirmed: true, key: shop.key, rev: shop.rev,
  expires: Date.now() + 60000, date: '2026-10-12', deadline: '2026-10-25', currency: 'EUR',
  kind: 'Order', description: 'poster prints', customer: 'Léa Wu', value: '55.75' };
const initial = apply(shop, order);
const id = view(initial).jobs[0].id;
const pay = value => apply(initial, { ...order, kind: 'Payment', order: id, rev: initial.rev, id: 'paid', value });
const book = pay('10.25');
const o = view(book).jobs[0];
const review = () => render(Reminder, { s: book, o, close: assert.fail, load: assert.fail });
const message = () => review().match(/<textarea[^>]*>(.*?)<\/textarea>/s)[1];
const draft = { book, fresh: book, id, tone: 'Friendly', channel: 'email', personal: true };

test('personal draft identifies the sender and uses the order currency after partial payment', () => {
  const text = message();
  for (const part of ['Léa Wu', 'poster prints', 'EUR 45,5', order.deadline, 'Maple Studio'])
    assert.ok(text.includes(part), text);
  assert.equal(checkReminder({ ...draft, text }, assert.fail), text);
  assert.doesNotMatch(review(), /USD|\+234/);
});
test('Shadow Mode labels the hypothetical amount and never changes the draft or ledger', () => {
  const before = structuredClone(book);
  const html = render(DiscountReview, { o, p: preview(o, '5'), locale: book.locale });
  assert.match(html, /Shadow Mode.*If discounted.*EUR 40,5/s);
  assert.match(html, /Reminders.*EUR 45,5/);
  assert.doesNotMatch(message(), /Shadow Mode|40,5|discount/i);
  assert.deepEqual(book, before);
});

test('a settled order opens without a stale amount or share controls', () => {
  const html = render(Reminder, { s: pay('55.75'), o, close: assert.fail, load: assert.fail });
  assert.match(html, /Balance settled/);
  assert.doesNotMatch(html, /textarea|WhatsApp|45,5/);
});

test('removing the signature is an edit and still requires review', () => {
  const text = message().split('\n')[0];
  assert.equal(checkReminder({ ...draft, text }, () => false), null);
});
