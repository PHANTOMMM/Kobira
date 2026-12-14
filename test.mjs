import assert from "node:assert/strict";
import { existsSync } from "node:fs";
let L = existsSync("./ledger.mjs") ? await import("./ledger.mjs") : {};
assert.equal(typeof L.post, "function", "missing ledger posting");
const { post, report, demo } = L;
let s = demo(),
  sale = {
    kind: "Sale",
    id: "a",
    c: 0,
    p: 0,
    q: 5,
    price: 600000,
    paid: 1800000,
  },
  pay = { kind: "Repayment", id: "b", c: 0, paid: 500000 };
s = post(s, sale);
function check(paid, debt) {
  let x = report(s);
  assert.deepEqual(
    [x.sales, x.paid, x.debt[0], x.stock[0]],
    [3000000, paid, debt, 5],
  );
}
check(1800000, 1200000);
s = post(s, pay);
s = post(s, pay);
check(2300000, 700000);
for (let t of [
  { ...sale, q: 6 },
  { ...sale, q: 2.5 },
  { ...pay, paid: 700001 },
  { ...sale, paid: null },
  { ...sale, paid: 3000001 },
  { ...sale, c: -1 },
  { ...sale, paid: 3000000, fix: "a" },
])
  assert.throws(() => post(s, { ...t, id: "z" }));
assert.equal(report(s, "2000-01-01").sales, 0);
assert.equal(report(s, "2000-01-01").debt[0], 700000);
console.log("Ledger checks passed");
