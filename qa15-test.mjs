import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { transformSync } from 'esbuild';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';

// Transform only the component under test, in memory. No app build or OCR downloads.
const require = createRequire(import.meta.url);
function component(name, overrides = {}) {
  const source = readFileSync(new URL(`./${name}.tsx`, import.meta.url), 'utf8');
  const { code } = transformSync(source, { loader: 'tsx', jsx: 'automatic', format: 'cjs' });
  const exports = {};
  new Function('module', 'require', code)(exports, id => overrides[id] ?? require(id));
  return exports.exports;
}
const s = { name: 'Test Store', people: ['Customer 15'], locale: 'en-US', zone: 'UTC', accepted: ['USD','CAD'] };
const { Invoice } = component('invoice');
for (const [currency, expected] of [['JPY', '120'], ['KWD', '0,120'], ['EUR', '1,20']]) {
  test(`${currency} invoice respects currency precision and German locale`, () => {
    const o = { id: 'precision', c: 0, date: '2025-02-01', description: 'Fabric', currency, amount: 120, paid: 0, due: 120 };
    const html = renderToStaticMarkup(createElement(Invoice, { s: { ...s, locale: 'de-DE' }, o }));
    assert.ok(html.includes(`Total <span>${currency} ${expected}</span>`));
    assert.ok(html.includes(`Balance due <span>${currency} ${expected}</span>`));
  });
}
for (const kind of ['Order', 'Sale']) {
  test(`${kind} print shows actual quantity and partial credit`, () => {
    const o = { id: 'QA15:0', c: 0, date: '2025-02-01', description: 'Fabric', kind, quantity: '2.5', currency: 'CAD', amount: 12550, paid: 5045, due: 7505 };
    const html = renderToStaticMarkup(createElement(Invoice, { s, o }));
    for (const line of ['<td>Fabric</td><td>2.5</td><td>CAD 125.50</td>', 'Total <span>CAD 125.50</span>', 'Confirmed credits <span>CAD 50.45</span>', 'Balance due <span>CAD 75.05</span>']) assert.ok(html.includes(line), line);
  });
}
