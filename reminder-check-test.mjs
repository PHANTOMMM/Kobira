import test from "node:test";
import assert from "node:assert/strict";
import { apply, migrate, view } from "./global.mjs";
import { business } from "./orders.mjs";
import { reminder } from "./inbox.mjs";

import * as checks from "./reminder-check.mjs";
const order = {
  id: "job", confirmed: true, key: "shop", rev: 0,
  expires: Date.now() + 60000, date: "2026-12-14", currency: "NGN",
  kind: "Order", description: "dress", customer: "Sarah", value: "70000",
};
const book = apply(migrate(business("shop", "Test", "Services", "NGN", "Africa/Lagos", "en-NG")), order);
const { id } = view(book).jobs[0];
const text = reminder(book, id, "Friendly");
const draft = { book, fresh: book, id, text, tone: "Friendly", channel: "wa", phone: "+234 801 234 5678" };

test("WhatsApp requires explicit approval of the named recipient, number and current balance", () => {
  assert.equal(typeof checks.checkReminder, "function");
  let prompt;
  assert.equal(checks.checkReminder(draft, message => { prompt = message; return false; }), null);
  assert.match(prompt, /Sarah/);
  assert.ok(prompt.includes(draft.phone.replaceAll(" ", "")));
  assert.match(prompt, /NGN 70,000/);
  assert.equal(checks.checkReminder(draft, () => true), `https://wa.me/2348012345678?text=${encodeURIComponent(text)}`);
});
test("local, missing or malformed numbers cannot open a draft", () => {
  for (const phone of ["", "08012345678", "2348012345678", "+0123456789", "+2345", "+1234567890123456", "+123 456 789?text=X", "+123 456 78\n123", "+123+456789"]) {
    assert.throws(() => checks.checkReminder({ ...draft, phone }, assert.fail), /international/);
  }
});
test("no channel can share a stale, unavailable or settled balance", () => {
  const payment = value => apply(book, { ...order, id: "payment", kind: "Payment", order: id, rev: book.rev, value });
  for (const channel of ["wa", "email", "copy", "share"]) {
    const check = fresh => checks.checkReminder({ ...draft, fresh, channel }, assert.fail);
    assert.throws(() => check(null), /Cannot check/);
    assert.throws(() => check(payment("70000")), /Balance settled/);
    assert.throws(() => check(payment("20000")), /Records changed/);
    assert.throws(() => check({ ...payment("20000"), rev: book.rev }), /Records changed/);
    assert.throws(() => check({ ...book, people: ["Alice"] }), /Records changed/);
    assert.throws(() => check({ ...book, rev: book.rev + 1 }), /Records changed/);
    assert.throws(() => check({ ...book, key: "other" }), /Records changed/);
  }
});
test("a balance refresh cannot reuse Sarah's WhatsApp number for a corrected customer", () => {
  const correct = customer => apply(book, { ...order, kind: "Correct", id: "fix", rev: book.rev,
    target: view(book).active[0].id, reason: "Order correction", customer, value: "90000" });
  const request = { ...draft, text: text.replace("70,000", "75,000") };
  let refreshed;
  assert.equal(checks.checkReminder({ ...request, fresh: correct("Sarah") }, assert.fail,
    message => { refreshed = message; }), null);
  assert.match(refreshed, /Sarah.*NGN 90,000/);
  assert.throws(() => checks.checkReminder({ ...request, fresh: correct("Alice") }, assert.fail, assert.fail), /recipient changed/i);
});
test("edited amounts need separate approval on every channel, even if the original amount remains", () => {
  for (const channel of ["wa", "email", "copy", "share"]) {
    for (const edited of [text.replace("70,000", "700,000"), text + " Pay $600 instead.", "Please pay tomorrow."]) {
      const request = { ...draft, channel, text: edited };
      let prompt;
      assert.equal(checks.checkReminder(request, message => { prompt = message; return false; }), null);
      assert.match(prompt, /edited/i);
      assert.match(prompt, /NGN 70,000/);
      assert.ok(prompt.includes(edited));
      assert.ok(checks.checkReminder(request, () => true));
    }
    if (channel !== "wa") assert.equal(checks.checkReminder({ ...draft, channel, phone: "" }, assert.fail), text);
  }
});
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { transformSync } from "esbuild";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

test("review shows customer, current balance and international WhatsApp field outside the editable message", async () => {
  const file = new URL("./Reminder.tsx", import.meta.url);
  assert.ok(existsSync(file), "Missing Reminder component");
  const hook = registerHooks({
    load(url, context, next) {
      if (url !== file.href) return next(url, context);
      const { code } = transformSync(readFileSync(file, "utf8"), { loader: "tsx", jsx: "automatic" });
      return { format: "module", source: code, shortCircuit: true };
    },
  });
  try {
    const { Reminder } = await import(file.href);
    const html = renderToStaticMarkup(createElement(Reminder, { s: book, o: view(book).jobs[0] }));
    assert.match(html, /<textarea[^>]*>[^<]*70,000/);
    const outside = html.replace(/<textarea.*?<\/textarea>/s, "");
    assert.match(outside, /Sarah/);
    assert.match(outside, /Current balance: NGN 70,000/);
    assert.match(outside, /international WhatsApp number/i);
    assert.match(outside, /type="tel"/);
    assert.match(outside, /Send via WhatsApp/);
  } finally { hook.deregister(); }
});
