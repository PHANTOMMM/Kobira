import assert from "node:assert/strict";
import { apply, migrate, view, estimate } from "./global.mjs";
import { business } from "./orders.mjs";
import { interpret } from "./converse.mjs";
let s = migrate(business("t", "Work", "Mixed", "USD", "UTC", "en-US"));
s.accepted.push("GBP", "NGN");
let date = "2026-12-14",
  d = (kind, x) => ({
    kind,
    key: s.key,
    rev: s.rev,
    date,
    confirmed: true,
    expires: Date.now() + 50000,
    id: crypto.randomUUID(),
    currency: "USD",
    ...x,
  });
let save = (k, x) => (s = apply(s, d(k, x)));
save("Order", { customer: "Jo", value: "65", description: "Tune-up" });
save("Product", {
  description: "Cable",
  unit: "unit",
  value: "15",
  stock: "7",
});
save("Sale", { customer: "Jo", product: 0, quantity: "2" });
let [a, b] = view(s).jobs;
let split = d("Payment", {
  order: a.id,
  value: "35",
  allocations: { [b.id]: "20" },
});
let before = structuredClone(s);
assert.throws(() => apply(s, { ...split, allocations: { [b.id]: "40" } }));
assert.deepEqual(before, s);
s = apply(s, split);
assert.deepEqual(apply(s, split), s);
assert.deepEqual(
  view(s).jobs.map((o) => o.due),
  [5000, 1000],
);
assert.equal(view(s, date).groups.USD.paid, 3500);
save("Expense", { description: "Paper", value: "30", currency: "GBP" });
let v = view(s, date);
let copy = structuredClone(v);
let r = estimate(v, "USD", { GBP: "1.25" }, date);
assert.equal(r.totals.spent, 3750);
assert.deepEqual(v, copy);
assert.deepEqual(estimate(v, "USD", {}, date).excluded, ["Paper · GBP"]);
assert.throws(() => estimate(v, "USD", { GBP: "0" }, date));
assert.equal(interpret(s, "Jo paid 12.50 dollars", date).value, "12.50");
assert.throws(() =>
  interpret(s, "Jo bought 2 cables for 15 and paid 10", date),
);
assert.throws(() =>
  interpret(s, "Jo bought 2 cables and paid 10 plus spent 4 on food", date),
);
console.log(
  "PASS split allocation, rejection, retry, conversions, missing rates, unsupported clauses",
);
