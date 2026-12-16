import assert from "node:assert/strict";
import test from "node:test";
import { interpret } from "./converse.mjs";

const tailor = { people: ["Ada"], currency: "NGN", accepted: ["NGN"], locale: "en-NG" };
const parse = phrase => interpret(tailor, `Abeg I don tire! Ada ${phrase} 15k`, "2026-12-15");

for (const phrase of ["go pay", "go still pay", "go  pay", "say she go soon pay", "no pay", "no paid", "no dey pay", "no yet pay", "never pay"]) {
  test(`Hold unconfirmed payment: ${phrase}`, () => {
    assert.throws(() => parse(phrase), /No confirmed payment/);
  });
}

test("A completed payment still produces the right draft", () => {
  const draft = parse("don pay");
  assert.equal(draft.kind, "Payment");
  assert.equal(draft.customer, "Ada");
  assert.equal(draft.value, "15000");
});
