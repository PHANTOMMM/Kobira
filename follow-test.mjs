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
let say = (t) => interpret(s, t, date);
assert.equal(say("Sarah sent 30k yesterday.").date, "2026-12-13");
assert.equal(say("Sarah paid 30k for the dress.").hint, "dress");
assert.equal(say("Got 30k from Sarah.").customer, "Sarah");
assert.equal(say("Collected 30k from Sarah").kind, "Payment");
for (let t of [
  "Sarah hasn't paid 30k",
  "Sarah promised to pay tomorrow",
  "Sarah never sent 30k",
  "Sarah no pay 30k",
  "Sarah will send 30k",
  "Sarah did not pay 30k",
])
  assert.throws(() => say(t));
let pair = say("Sarah paid 30k and I spent 5k on fuel.");
assert.equal(pair.kind, "Catch");
assert.equal(pair.parts.length, 2);
assert.equal(pair.parts[1].order, undefined);
console.log(
  "PASS yesterday, job reference, inbound variants, nonpayments, separate expense",
);
import { propose, reconcile, reminder } from "./inbox.mjs";
const proofs = ['Transfer','Total'].map(label=>propose(s,{name:label,image:true,text:`From Sarah\n${label} NGN 20000\nRef: BANK-777\n${date}`},date));
for(const pair of [proofs,[...proofs].reverse()]){
  const checked=reconcile(s,pair);
  assert.equal(checked.find(r=>r.kind==='Expense').conflict,true);
  const pay=checked.find(r=>r.kind==='Payment');
  assert.equal(pay.conflict,undefined);
  pay.received=true;
  assert.throws(()=>apply(s,{...d,id:'cross',rev:s.rev,kind:'Catch',items:checked}),/same reference/i);
}
assert(!reconcile(s,[proofs[0],{...proofs[1],ref:'OTHER'}]).some(r=>r.conflict));
// Same transfer, now dated by the bank instead of the customer's message.
const first = { ...d, id: 'linked', rev: s.rev, kind: 'Catch', items: [
  { ...proofs[0], received: true, sources: proofs.flatMap(x => x.sources) },
] };
const linked = apply(s, first);
assert.equal(apply(linked, first), linked);
const again = reconcile(linked, [{ ...proofs[0], date: '2026-12-13' }]);
assert.equal(again[0].matches.length, 1);
again[0].received = true;
const repeat = { ...first, id: 'reimport', rev: linked.rev, items: again };
assert.throws(() => apply(linked, repeat), /duplicate/i);
assert.equal(view(linked).jobs[0].due, 5000000);
const chat = propose(s, { name: 'chat', text: 'Sarah sent NGN 20000' }, date);
const merged = reconcile(s, [chat, proofs[0]]);
assert.equal(merged.length, 1);
merged[0].received = true;
const saved = apply(s, { ...first, items: merged });
assert.deepEqual(reconcile(saved, again)[0].matches, [saved.log.at(-1).id]);
assert.throws(() => apply(saved, repeat), /duplicate/i);
console.log('PASS repeat import across dates, including references on secondary evidence');
let items = [
  "Sarah sent NGN 30000",
  "From Sarah\nTransfer NGN 30000\n2026-12-14",
  "Fabric Store\nTOTAL NGN 25000\n2026-12-14",
].map((text, i) => propose(s, { name: "source " + i, text, image: !!i }, date));
let rows = reconcile(s, items);
assert.equal(rows.length, 2);
assert.equal(rows[0].sources.length, 2);
assert.equal(rows[1].target, "job:2");
let batch = { ...d, id: "review", rev: s.rev, kind: "Catch", items: rows };
assert.throws(() => apply(s, batch));
rows[0].received = true;
rows[1].kind = "Attach";
let changed = apply(s, batch);
assert.equal(apply(changed, batch), changed);
let o = view(changed).jobs[0];
assert.equal(o.due, 4000000);
assert.equal(o.costs.NGN, 2500000);
assert.equal(preview(o, "15000").due, 2500000);
assert.equal(changed.log.at(-2).sources.length, 2);
assert.match(reminder(changed, o.id, "Friendly"), /40,000/);
let paid = apply(changed, {
  ...d,
  kind: "Payment",
  id: "final",
  rev: changed.rev,
  order: o.id,
  value: "40000",
});
assert.throws(() => reminder(paid, o.id, "Firm"));
assert.throws(() =>
  apply(s, { ...batch, items: [rows[0], { ...rows[0], value: "80000" }] }),
);
assert.equal(view(s).jobs[0].due, 7000000);
console.log(
  "PASS duplicate evidence, batch retry, expense unchanged, preview, atomic rejection and stale reminder",
);
let batchSource = {
  name: "Message",
  text: "Sarah paid 30k and I spent 5k on fuel.",
};
let suggestions = propose(s, batchSource, date);
assert.equal(suggestions.kind, "Catch");
assert.equal(suggestions.parts[0].order, o.id);
assert.equal(suggestions.parts[1].order, undefined);
assert.equal(suggestions.parts[1].sources[0].name, "Message");
import { Vault } from "./vault.mjs";
import { DatabaseSync } from "node:sqlite";
import { backup } from "./global.mjs";
let database = new DatabaseSync(":memory:"),
  store = new Vault(database),
  a = store.issue("fictional", "A"),
  b = store.issue("fictional", "B");
let personal = migrate(
  business("v3:personal", "Test", "Services", "NGN", "Africa/Lagos", "en-NG"),
);
personal = apply(personal, { ...d, key: personal.key });
store.handle(a, {
  action: "import",
  id: "start",
  approved: true,
  data: backup(personal),
  rev: 0,
});
let op = {
  action: "push",
  id: batch.id,
  d: { ...batch, key: personal.key },
  rev: personal.rev,
};
store.handle(a, op);
store.handle(a, op);
let fromB = () => view(store.handle(b, { action: "pull" }).book).jobs[0];
assert.equal(preview(fromB(), "15000").due, 2500000);
assert.equal(fromB().due, 4000000);
assert.equal(fromB().costs.NGN, 2500000);
database.close();
console.log(
  "PASS Sarah batch twice, B session reads 40000 after 25000 preview, fabric 25000",
);
assert.equal(say("Sarah don pay 30k").customer, "Sarah");
assert.throws(() => say("Sarah never pay 30k"));
