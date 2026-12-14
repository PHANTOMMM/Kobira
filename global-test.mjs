import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { demo, post, report, day } from "./ledger.mjs";
import { business, approve, empty } from "./orders.mjs";
import * as g from "./global.mjs";
let old = post(
  {
    ...demo(),
    key: "personal",
    currency: "NGN",
    locale: "en-NG",
    zone: "Africa/Lagos",
    journal: [],
  },
  { id: "a", kind: "Sale", p: 0, c: 0, q: 5, price: 600000, paid: 1800000 },
);
old = post(old, { id: "b", kind: "Repayment", c: 0, paid: 500000 });
old = approve(old, {
  ...empty(old, "Order"),
  customer: "A",
  description: "Design",
  value: "90",
  deposit: "50",
  costs: [{ amount: "20", label: "travel" }],
  matched: true,
});
const orig = structuredClone(old);
let copy = g.restore(g.backup(old), "personal");
assert.deepEqual(old, orig);
assert.equal(JSON.stringify(copy.events), JSON.stringify(old.events));
assert.deepEqual(copy.journal, old.journal);
assert.deepEqual(g.migrate(copy), copy);
assert.deepEqual(g.restore(g.backup(copy), "personal"), copy);
assert.throws(() => g.restore(g.backup(copy), "sample"));
assert.throws(() =>
  g.restore(g.backup(copy).replace("600000", "1"), "personal"),
);
assert.equal(g.view(copy).stock[0], 5);
assert.equal(g.view(copy).groups.NGN.due, 704000);
assert.equal(g.view(copy).groups.NGN.spent, 2000);
console.log(
  "PASS migration, restore, idempotency, legacy debt/cost/stock and scope",
);
let s = g.migrate(
  business("mine", "Example", "Services", "USD", "UTC", "en-US"),
);
s.accepted = ["USD", "GBP", "NGN"];
const draft = (kind, x = {}) => ({
    key: s.key,
    id: crypto.randomUUID(),
    rev: s.rev,
    expires: Date.now() + 900000,
    kind,
    date: day(new Date(), s.zone),
    currency: "USD",
    confirmed: true,
    ...x,
  }),
  save = (k, x) => (s = g.apply(s, draft(k, x)));
assert.equal(g.amount("1.234,56", "USD", "de-DE"), 123456);
assert.equal(g.amount("1.5 thousand", "NGN"), 150000);
assert.equal(g.amount("1.234", "KWD"), 1234);
assert.equal(g.amount("30", "JPY"), 30);
assert.throws(() => g.amount("2.5", "JPY"));
assert.throws(() => g.amount("0.009", "USD"));
let project = draft("Order", {
  customer: "Daniel",
  description: "website",
  value: "800",
  deposit: "300",
});
s = g.apply(s, project);
assert.deepEqual(g.apply(s, project), s);
assert.throws(() => g.apply(s, { ...project, id: "stale" }));
save("Booking", {
  customer: "Priya",
  description: "Shoot",
  currency: "GBP",
  value: "500",
  deposit: "200",
  delivery: "2027-01-03",
  time: "13:00",
  zone: "UTC",
});
let order = g.view(s).jobs[1].id;
save("Schedule", { order, delivery: "2027-01-04", time: "11:00", zone: "UTC" });
assert.equal(g.view(s).jobs[1].paid, 20000);
save("Expense", { currency: "NGN", description: "Materials", value: "25000" });
let { groups: G } = g.view(s);
assert.deepEqual(
  [G.USD.paid, G.USD.due, G.GBP.paid, G.GBP.due, G.NGN.spent],
  [30000, 50000, 20000, 30000, 2500000],
);
let before = structuredClone(s.log);
save("Settings", { preset: "Mixed", currency: "GBP" });
assert.deepEqual(s.log, before);
save("Product", {
  description: "Charger",
  unit: "piece",
  value: "20",
  stock: "8",
});
save("Sale", { product: 0, customer: "Ren", quantity: "3", paidUnits: "2" });
let v = g.view(s);
assert.equal(v.stock[0], 8);
assert.equal(v.jobs[2].due, 2000);
save("Deliver", { order: v.jobs[2].id });
assert.equal(g.view(s).stock[0], 5);
console.log(
  "PASS native groups, precision, preference, booking, fulfilment and stale writes",
);
let snapshot = structuredClone(s);
assert.equal(g.preview(v.jobs[0], "10", true).due, 42000);
assert.deepEqual(s, snapshot);
save("Order", { customer: "X", value: "100", description: "Design" });
let fx = draft("Settlement", {
  order: g.view(s).jobs.at(-1).id,
  value: "150000",
  currency: "NGN",
  applied: "100",
  source: "Contract",
});
assert.throws(() => g.apply(s, fx));
fx.rate = "1500";
let settled = g.apply(s, fx);
assert.equal(g.view(settled).jobs.at(-1).due, 0);
assert.equal(g.view(settled).groups.NGN.paid, 15000000);
assert.equal(g.view(settled).groups.USD.paid, g.view(s).groups.USD.paid);
assert.deepEqual(g.apply(settled, fx), settled);
s = settled;
save("Undo", { order: fx.order, target: fx.id + ":0", reason: "Error" });
assert.equal(g.view(s).jobs.at(-1).due, 10000);
await g.readBook("mine", () => s);
let put = IDBObjectStore.prototype.put;
IDBObjectStore.prototype.put = function (...args) {
  let x = put.apply(this, args);
  this.transaction.abort();
  return x;
};
await assert.rejects(
  g.readBook("mine", (cur) =>
    g.apply(cur, draft("Expense", { value: "50", description: "Paper" })),
  ),
);
IDBObjectStore.prototype.put = put;
assert.deepEqual(await g.readBook("mine"), s);
console.log(
  "PASS preview, explicit FX, no duplicate receipt, undo, interrupted write",
);
let linked = draft("Expense", {
  value: "500",
  currency: "NGN",
  description: "Material",
  order: project.id + ":0",
});
s = g.apply(s, linked);
let source = g.view(s).expenses.at(-1),
  spent = g.view(s).groups.NGN.spent;
assert.equal(g.view(s).jobs[0].contribution, null);
save("Attach", { target: source.id, doc: "RCPT-1" });
assert.equal(g.view(s).groups.NGN.spent, spent);
let fix = draft("Correct", {
  target: source.id,
  order: source.order,
  currency: "NGN",
  value: "600",
  reason: "price",
});
s = g.apply(s, fix);
assert.equal(g.view(s).groups.NGN.spent, spent + 10000);
assert.throws(() => g.apply(s, { ...fix, id: "other", rev: s.rev }));
assert.throws(() => g.apply(s, draft("Expense", { expires: 1 })));
assert.throws(() =>
  g.apply(s, draft("Payment", { order: project.id + ":0", value: "501" })),
);
assert.throws(() =>
  g.apply(
    s,
    draft("Booking", {
      customer: "Other",
      description: "Photo",
      value: "5",
      delivery: "2027-01-04",
      time: "11:00",
      zone: "UTC",
    }),
  ),
);
save("Return", { order: v.jobs[2].id, refund: true });
assert.equal(g.view(s).stock[0], 8);
assert.equal(g.view(s).groups.USD.refunds, 4000);
console.log(
  "PASS cross currency job, evidence, correction, overpayment, booking conflict and refund",
);
