import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildSync } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { apply, migrate, preview, view } from './global.mjs';
import { business } from './orders.mjs';
import { reminder } from './inbox.mjs';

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
const order = { id: 'job', confirmed: true, key: 'shop', rev: 0, expires: Date.now() + 60000,
  date: '2026-12-14', currency: 'NGN', kind: 'Order', description: 'dress', customer: 'Sarah', value: '70000' };
const initial = apply(migrate(business('shop', 'Test', 'Services', 'NGN', 'Africa/Lagos', 'en-NG')), order);
const id = view(initial).jobs[0].id;
const pay = (s, key, value) => apply(s, { ...order, kind: 'Payment', order: id, rev: s.rev, id: key, value });
const current = pay(initial, 'first', '30000');

test('Shadow Mode never puts the hypothetical balance into the reminder', () => {
  const { Reminder, DiscountReview } = components('Reminder.tsx');
  const before = structuredClone(current);
  const o = view(current).jobs[0];
  const p = preview(o, '15000');
  const html = render(Reminder, { s: current, o, close: assert.fail, load: assert.fail });
  assert.match(html, /Shadow Mode discounts are not saved/);
  assert.ok(html.includes(reminder(current, id, 'Friendly')));
  assert.doesNotMatch(html, /25,000/);
  const review = render(DiscountReview, { o, p, locale: current.locale });
  assert.match(review, /Confirmed due.*40,000/);
  assert.match(review, /If discounted.*25,000/);
  assert.match(review, /Reminders.*40,000/);
  assert.deepEqual(current, before);
});

const account = components('account.tsx');
function restoreReview(current, snapshot) {
  assert.equal(typeof account.RestoreReview, 'function');
  return render(account.RestoreReview, { current, snapshot });
}

test('restore lists only current payments missing from the snapshot, not net changes', () => {
  const later = pay(current, 'second', '12000');
  const alternative = pay(current, 'different', '12000');
  const before = structuredClone([later, alternative]);
  const html = restoreReview(later, alternative);
  assert.match(html, /1 payment will disappear/);
  assert.match(html, /Sarah.*dress.*NGN 12,000.*2026-12-14.*second:0/);
  assert.doesNotMatch(html, /first:0|different:0|30,000/);
  assert.deepEqual([later, alternative], before);
});

test('restoring a superset removes no payments', () => {
  assert.match(restoreReview(initial, current), /No current payments will disappear/);
});

test('a reversed payment is not active even if it is in snapshot history', () => {
  const corrected = apply(current, { ...order, id: 'fix', rev: current.rev, kind: 'Correct',
    order: id, target: 'first:0', reason: 'Wrong amount', value: '15000' });
  assert.match(restoreReview(current, corrected), /NGN 30,000.*first:0/);
  const html = restoreReview(corrected, initial);
  assert.match(html, /1 payment will disappear/);
  assert.match(html, /NGN 15,000/);
  assert.doesNotMatch(html, /first:0/);
});
