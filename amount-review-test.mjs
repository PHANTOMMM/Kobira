import assert from "node:assert/strict";
import { test } from "node:test";
import { amount, apply, migrate, view } from "./global.mjs";
import { business } from "./orders.mjs";

test("German inputs explain decimal commas without guessing the amount", () => {
  for (const input of ["1234.56", "1,234.56"]) {
    assert.throws(() => amount(input, "EUR", "de-DE"), /decimal.*1\.234,56/i);
  }
  assert.equal(amount("1.234,56", "EUR", "de-DE"), 123456);
  assert.equal(amount("1.234", "EUR", "de-DE"), 123400);
  assert.throws(() => amount("1,234", "EUR", "de-DE"), /Too many decimal/);
});

const book = migrate(business("review", "Store", "Mixed", "USD", "UTC", "en-US"));
function draft(s, kind, value, fields) {
  return {
    kind, value, key: s.key, rev: s.rev, date: "2026-12-14", confirmed: true,
    expires: Date.now() + 50000, id: crypto.randomUUID(), currency: "USD", ...fields,
  };
}
const first = apply(book, draft(book, "Order", "65", { customer: "Jo", description: "Repair" }));
const s = apply(first, draft(first, "Order", "35", { customer: "Jo", description: "Parts", deposit: "5" }));
const [a, b] = view(s).jobs;
for (const [payment, split, attempted, due, available] of [
  ["35", "40", "40", "30", "35"],
  ["20", "20", "20", "30", "20"],
  ["90", "20", "70", "65", "70"],
]) {
  test(`invalid split ${split} of ${payment} shows amount and both balances`, () => {
    const before = structuredClone(s);
    const d = draft(s, "Payment", payment, { order: a.id, allocations: { [b.id]: split } });
    assert.throws(() => apply(s, d), (err) => {
      assert.match(err.message, new RegExp(`split.*USD ${attempted}.*due.*USD ${due}.*payment.*USD ${available}`, "i"));
      return true;
    });
    assert.deepEqual(s, before);
  });
}
