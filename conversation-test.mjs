import { interpret } from "./converse.mjs";
import assert from "node:assert/strict";
import { demo } from "./ledger.mjs";
import { apply, migrate, view, preview } from "./global.mjs";
import fx from "./fixture.json" with { type: "json" };
let s = migrate({ ...demo(), key: "x", currency: "NGN", locale: "en-NG" });
s.accepted = ["NGN", "USD", "CAD", "GBP"];
let say = (t) => interpret(s, t, fx.today);
assert.equal(say("Mama T bought two bags of rice and paid for one").product, 1);
assert.equal(
  say(
    "Mama T took five crates of eggs at six thousand each. She paid for three.",
  ).paidUnits,
  "3",
);
assert.equal(say("I spent 1.5 thousand naira on fuel").value, "1500");
assert.equal(say("I spent 5k on fuel").description, "fuel");
assert.equal(say("A paid 50 dollars").ambiguous, true);
let [a, b, c, h, q, z] = fx.steps;
for (let i of [a, b, c]) {
  let d = say(i.say);
  if (i === a) assert.equal(d.delivery, i.confirmDate);
  let o = view(s).jobs[0];
  s = apply(s, {
    ...d,
    id: i.operationId,
    rev: s.rev,
    key: s.key,
    date: fx.today,
    expires: Date.now() + 10000,
    confirmed: true,
    ...(o
      ? { order: o.id, target: view(s).expenses[0].id, reason: "Correction" }
      : {}),
  });
  o = view(s).jobs[0];
  assert.deepEqual(
    [o.due, o.paid, o.contribution],
    [
      i.afterConfirm.due * 100,
      i.afterConfirm.paid * 100,
      i.afterConfirm.projectedContribution * 100,
    ],
  );
}
for (let t of [
  "Sarah just paid another 30k",
  "Sarah sent 30k",
  "Sarah paid me 30k today",
  "Sarah don pay 30k",
  "Received 30k from Sarah",
]) {
  let d = say(t);
  assert.deepEqual(
    [d.customer, d.kind, d.value],
    ["Sarah", "Payment", "30000"],
  );
}
assert.equal(say(h.say).kind, "Preview");
assert.equal(say(q.say).kind, "Query");
assert.throws(() => say(z.say));
assert.equal(
  say("Book a GBP 500 shoot for Priya. She paid GBP 200.").customer,
  "Priya",
);
assert.equal(
  say(
    "Daniel approved an USD 800 website and paid USD 300. Final payment is due on delivery.",
  ).deposit,
  "300",
);
assert.throws(() => say("Sarah paid 30k and also bought four hats"));
console.log(
  "PASS conversational Sarah, retail catalog, standalone expense, ambiguity, five payment variants and booking",
);
