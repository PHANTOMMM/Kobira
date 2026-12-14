import assert from "node:assert/strict";
import { understand, validateSuggestion } from "./language.mjs";
import { business } from "./orders.mjs";
import { migrate } from "./global.mjs";
let s = migrate(business("j", "Studio", "Services", "USD", "UTC", "en-US")),
  date = "2026-12-14",
  text = "Lou forwarded USD 150",
  x = {
    kind: "Payment",
    wording: "Lou paid USD 150",
    evidence: ["Lou", "USD 150"],
  };
let check = (t, z) => validateSuggestion(s, t, date, z);
assert.equal(check(text, x).value, "150");
for (let z of [
  { ...x, wording: "Lou paid USD 150k" },
  { ...x, wording: "Lin paid USD 150" },
  { ...x, confirmed: true },
  { ...x, kind: "Sale" },
  { ...x, evidence: ["unknown"] },
])
  assert.throws(() => check(text, z));
for (let prefix of ["What if ", "Never ", "How much "])
  assert.throws(() => check(prefix + text, x));
await assert.rejects(understand(s, text, date));
assert.equal((await understand(s, "Lou sent USD 150", date)).kind, "Payment");
console.log(
  "PASS model boundary checks and unavailable-model fallback, no live model inference",
);
