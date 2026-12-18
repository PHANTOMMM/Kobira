import assert from "node:assert/strict";
import { report, status } from "./finance.mjs";
const day = "2024-03-01",
  e = (kind, amount, date = day, currency = "NGN") => ({
    kind,
    amount,
    date,
    currency,
  });
const v = {
  groups: { NGN: { due: 50, paid: 999 }, USD: {} },
  active: [
    e("Payment", 100),
    e("Sale", 500),
    e("Cost", 30),
    e("Refund", 20),
    e("Payment", 50, "2024-02-29"),
    e("Payment", 80, day, "USD"),
    e("Expense", 7, "2024-02-23"),
  ],
};
const weekly = report(v, "NGN", "Weekly", day);
assert.equal(weekly.from, "2024-02-24");
assert.equal(weekly.bars.length, 7);
assert.equal(weekly.groups.NGN.paid, 150);
assert.equal(weekly.groups.NGN.due, 50);
assert.equal(weekly.net, 100);
assert.equal(weekly.groups.USD.paid, 80);
assert.equal(weekly.bars[5].paid, 50);
assert.equal(report(v, "NGN", "Monthly", day).from, "2024-03-01");
assert.equal(report(v, "NGN", "Daily", day).net, 50);
assert.equal(
  report(v, "NGN", "Custom", day, "2024-02-23", "2024-02-29").net,
  43,
);
assert(report(v, "USD", "Custom", day, day, "2024-02-01").error);
assert.deepEqual(
  [
    { due: 0 },
    { due: 1 },
    { due: 1, paid: 1 },
    { due: 1, paid: 1, deadline: "2024-02-28" },
  ].map((o) => status(o, day)),
  ["Paid", "Unpaid", "Partially paid", "Overdue"],
);
console.log("PASS periods, cash, currency isolation, statuses");
