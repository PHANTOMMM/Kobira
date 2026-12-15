import assert from "node:assert/strict";
import { interpret } from "./converse.mjs";
import { migrate, apply, view, preview } from "./global.mjs";
import { business } from "./orders.mjs";
let s = migrate(
    business("x", "Test", "Services", "NGN", "Africa/Lagos", "en-NG"),
  ),
  date = "2026-12-14",
  d = {
    id: "job",
    confirmed: true,
    key: "x",
    rev: s.rev,
    expires: Date.now() + 60000,
    date,
    currency: "NGN",
    kind: "Order",
    description: "wedding dress",
    customer: "Sarah",
    value: "150000",
    deposit: "80000",
    costs: [{ label: "fabric", value: "25000" }],
  };
s = apply(s, d);
import { reconstruct, reply, similar, link, normal } from "./threads.mjs";
assert.equal(normal("Sarah don wire me 25k"), "Sarah paid 25k");
assert(similar("Sahra", "Sarah"));
assert.equal(reply("actually make it 35k", []).amount, "35k");
assert.equal(reply("the wedding dress", ["wedding dress"]).index, 0);
assert.throws(() => reply("she never pay 35k", []));
const result = await reconstruct(
  s,
  {
    name: "chat.txt",
    text: "14/12/2026, 10:11 - Sarah: I sent 30k\n14/12/2026, 10:12 - Sarah: Actually make it 35k\n14/12/2026, 11:10 - Owner: I spent 5k on fuel\nSarah no pay 12k",
  },
  date,
);
console.log(result.map((x) => [x.kind, x.value]));
assert.equal(result.filter((x) => x.kind === "Payment").length, 1);
assert.equal(Number(result[0].value), 35000);
assert.equal(result[0].order, "job:0");
assert.equal(result[1].kind, "Expense");
assert.equal(result.at(-1).kind, "Evidence");
assert.equal(
  new URL(link("wa", "₦ 5 & 6")).searchParams.get("text"),
  "₦ 5 & 6",
);
assert(link("email", "Hello").startsWith("mailto:"));
console.log("PASS chat, correction, clarification, reminder links");
