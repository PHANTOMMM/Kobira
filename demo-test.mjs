import assert from "node:assert/strict";
import { view, backup, restore, apply, preview } from "./global.mjs";
import { report, status } from "./finance.mjs";
import { seedDemo } from "./demo.mjs";
for (const date of ["2026-01-01", "2024-03-01"]) {
  const s = seedDemo(date),
    v = view(s, date),
    g = v.groups.NGN;
  assert.equal(s.key, "v3:demo");
  assert.throws(() => restore(backup(s), "v3:personal"));
  assert.deepEqual(v.stock, [7, 14, 5]);
  assert.equal(v.jobs.length, 8);
  assert.deepEqual(
    new Set(v.jobs.map((j) => status(j, date))),
    new Set(["Paid", "Overdue", "Unpaid", "Partially paid"]),
  );
  assert.deepEqual(
    [
      report(v, "NGN", "Weekly", date).groups.NGN.paid,
      report(v, "NGN", "Weekly", date).groups.NGN.spent,
      g.due,
      g.overdue,
    ],
    [
      (80000 + 45000 + 12000 + 30000 + 6000 + 15000) * 100,
      (25000 + 3000 + 5000 + 2000) * 100,
      (70000 + 20000 + 30000 + 12000 + 35000) * 100,
      2000000,
    ],
  );
  assert.equal(report(v, "NGN", "Weekly", date).net, (188000 - 35000) * 100);
  assert.equal(v.groups.USD.due, 5000);
  const order = v.jobs[0].id,
    d = {
      key: s.key,
      id: "additional",
      rev: s.rev,
      expires: Date.now() + 60000,
      kind: "Payment",
      date,
      currency: "NGN",
      confirmed: true,
      order,
      value: "30000",
    };
  const t = apply(s, d);
  assert.deepEqual(apply(t, d), t);
  assert.equal(view(t).jobs[0].due, 4000000);
  assert.equal(preview(view(t).jobs[0], "15000").due, 2500000);
  assert.equal(view(t).jobs[0].due, 4000000);
  assert.throws(() => apply(s, { ...d, value: "70001" }));
}
console.log(
  "PASS demo balances, stock, status, date rollover, isolation, replay, overpayment and preview",
);
