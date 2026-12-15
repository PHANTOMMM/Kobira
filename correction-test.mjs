import assert from "node:assert/strict";
import test from "node:test";
import { correctPayment } from "./correction.mjs";

const people = ["Adanna", "Ada", "Ada Rose"];
const jobs = [
  { id: "old", c: 0, description: "Wedding dress", due: 50000, currency: "NGN" },
  { id: "new", c: 1, description: "Hair", due: 20000, currency: "NGN" },
  { id: "other", c: 2, description: "Nails", due: 30000, currency: "NGN" },
];
const draft = { kind: "Payment", text: "Adanna paid 100", order: "old", c: 0,
  customer: "Adanna", confirmed: true, explicit: true, allocations: { old: "10" },
  choices: ["old"], value: "100", currency: "NGN" };
const update = (replyText, rows = jobs, d = draft, aliases = {}) =>
  correctPayment({ ...d, replyText }, rows, i => people[i], aliases);

test('joint name and amount correction',()=>{
 const revise=replyText=>correctPayment({...draft,value:'10000',replyText},jobs,i=>['Ada','Bisi','Kemi'][i],{});
 const r=revise('No be Ada 10k, na Bisi 15k');
 assert.deepEqual([r.customer,r.value,r.confirmed],['Bisi','15000',false]);
 assert.equal(revise('No be Ada 10k, na Bisi').value,'');
});
test('cancel discards draft',()=>assert.equal(update('cancel'),null));
test("exact customer beats substrings and stale choices; switch requires review", () => {
  const before = structuredClone([jobs, draft]);
  const next = update("No, na Ada, not Adanna");
  assert.equal(next.order, "new");
  assert.equal(next.customer, "Ada");
  assert.equal(next.c, 1);
  assert.equal(next.value, "100");
  assert.equal(next.confirmed, false);
  assert.equal(next.explicit, false);
  assert.deepEqual(next.allocations, {});
  assert.ok(!next.choices?.includes("old"));
  assert.deepEqual([jobs, draft], before);
});
test("multiple open services for the corrected customer require a fresh selection", () => {
  const rows = [...jobs, { ...jobs[1], id: "second", description: "Braids" },
    { ...jobs[1], id: "paid", due: 0 }];
  const pending = update("No, na Ada, not Adanna", rows);
  assert.equal(pending.order, undefined);
  assert.equal(pending.c, undefined);
  assert.equal(pending.confirmed, false);
  assert.deepEqual(pending.choices, ["new", "second"]);
  assert.equal(update("the braids", rows, pending).order, "second");
});
test("partial, missing or rejected names never keep a selected order", () => {
  for (const text of ["Ad", "No, na Zainab, not Adanna", "not Adanna", "I meant Adan"]) {
    const pending = update(text);
    assert.equal(pending.order, undefined, text);
    assert.equal(pending.customer, undefined);
    assert.ok(pending.choices.length);
    assert.equal(pending.confirmed, false);
  }
});
test("English and Pidgin follow-ups respect aliases, collisions and explicit currency", () => {
  const aliases = { 1: ["Didi"] };
  for (const text of ["I meant Didi", "Actually, Ada!", "No, Ada not Adanna", "change to Ada", "for Ada"]) {
    assert.equal(update(text, jobs, draft, aliases).order, "new", text);
  }
  assert.deepEqual(update("Ada", jobs, draft, { 2: ["Ada"] }).choices, ["new", "other"]);
  assert.throws(() => update("Ada", jobs, { ...draft, explicitCode: "USD" }), /currency/);
});
test("amount and service corrections still work after an explicit order choice", () => {
  const rows = [...jobs, { ...jobs[0], id: "second", description: "Silk blouse" }];
  const next = update("the silk blouse", rows);
  assert.equal(next.order, "second");
  const amount = update("actually make it 35k", rows, next);
  assert.equal(amount.value, "35000");
  assert.equal(amount.order, "second");
  assert.equal(amount.confirmed, false);
  assert.deepEqual(amount.allocations, {});
});
test("Pidgin no be can reject a customer before or after a clear replacement", () => {
  for (const text of ["No be Adanna, na Ada", "Na Ada, no be Adanna", "No be Adanna na Ada"]) {
    const next = update(text);
    assert.equal(next.order, "new", text);
    assert.equal(next.confirmed, false);
  }
  for (const text of ["No be Ada", "No be Ada, na Ada", "Na Ada, no be Adanna, not Ada", "Ada no pay"]) {
    assert.equal(update(text).order, undefined, text);
  }
});
test("a later rejection of the proposed customer cannot be dropped", () => {
  const pending = update("Na Ada, not Adanna, not Ada");
  assert.equal(pending.order, undefined);
  assert.equal(pending.customer, undefined);
  assert.equal(pending.confirmed, false);
  assert.deepEqual(pending.allocations, {});
});
test("negated payment or conflicting names cannot become a positive match", () => {
  for (const text of ["Ada not paid", "No, na Ada, not Ada", "Ada not Adanna or Ada Rose"]) {
    assert.equal(update(text).order, undefined, text);
  }
});
test("selection shows only outstanding services with customer, date and due", async () => {
  const { orderOptions } = await import("./correction.mjs");
  const rows = [{ ...jobs[1], date: "2026-12-10" }, { ...jobs[0], due: 0 }];
  assert.deepEqual(orderOptions(rows, i => people[i], (n, c) => `${c} ${n}`, true),
    [["new", "Ada · Hair · 2026-12-10 · NGN 20000 due"]]);
});
