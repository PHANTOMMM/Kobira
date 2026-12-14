import { migrate, view, apply, amount, restore, backup } from "./global.mjs";
import { business, approve, empty } from "./orders.mjs";
import assert from "node:assert/strict";
let a = business("personal", "Works", "Services", "USD", "UTC", "en-US");
a = approve(a, {
  ...empty(a, "Order"),
  customer: "A",
  description: "Design",
  value: "90",
  deposit: "50",
  costs: [{ amount: "20", label: "travel" }],
  matched: true,
});
const b = restore(backup(a), "v3:personal");
assert.deepEqual(b.journal, a.journal);
assert.equal(view(b).groups.USD.due, 4000);
assert.deepEqual(restore(backup(b), b.key), b);
assert.throws(() => amount("1.2,3", "USD"));
assert.throws(() => restore(backup({ ...b, preset: "bad" }), b.key));
let d = {
  kind: "Payment",
  order: view(b).jobs[0].id,
  key: b.key,
  id: "test",
  rev: b.rev,
  confirmed: true,
  value: "1",
  date: "2026-12-14",
  expires: Date.now() + 10000,
  currency: "USD",
};
assert.throws(() => apply(b, { ...d, ambiguous: true }));
assert.throws(() => apply(b, { ...d, explicitCode: "GBP" }));
let x = apply(b, { ...d, kind: "Client", customer: "A", newClient: true });
assert.throws(() =>
  apply(x, {
    ...d,
    rev: x.rev,
    id: 'different-request',
    kind: "Order",
    customer: "A",
    description: "Work",
  }),
);
assert.deepEqual(view(x).groups, view(b).groups);
console.log(
  "PASS legacy owner restore, invalid backup, mixed separators, ambiguity, two identities and currency conflict",
);
