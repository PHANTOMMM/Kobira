import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { business } from "./orders.mjs";
import { migrate, view, apply, backup } from "./global.mjs";
import { Vault } from "./vault.mjs";
import "fake-indexeddb/auto";
import { enqueue, drain } from "./outbox.mjs";
let db = new DatabaseSync(":memory:"),
  server = new Vault(db),
  a = server.issue("verified-A", "A"),
  b = server.issue("verified-A", "B"),
  other = server.issue("verified-B", "C");
let s = migrate(
    business("v3:personal", "Works", "Services", "NGN", "UTC", "en-US"),
  ),
  d = {
    key: s.key,
    id: "job",
    confirmed: true,
    rev: s.rev,
    expires: Date.now() + 50000,
    date: "2026-12-14",
    kind: "Order",
    customer: "Sarah",
    description: "dress",
    value: "150000",
    deposit: "80000",
    currency: "NGN",
    costs: [{ label: "fabric", value: "25000" }],
  };
s = apply(s, d);
let data = backup(s);
let req = { action: "import", id: "guest1", data, rev: 0, approved: true };
let imported = server.handle(a, req);
assert.deepEqual(server.handle(a, req), imported);
assert.equal(server.handle(other, { action: "pull" }).book, null);
let pull = () => server.handle(b, { action: "pull" }).book;
assert.deepEqual(view(pull()).stock, view(s).stock);
assert.equal(view(pull()).jobs[0].due, 7000000);
assert.throws(() =>
  server.handle(other, { action: "preview", snapshot: imported.snapshot }),
);
let pay = {
  ...d,
  kind: "Payment",
  rev: pull().rev,
  id: "paid",
  order: "job:0",
  value: "30000",
};
let push = (x) =>
  server.handle(a, { action: "push", id: x.id, d: x, rev: x.rev });
let local = await enqueue("a", pull(), pay);
assert.equal(view(local).jobs[0].due, 4000000);
assert.equal(view(pull()).jobs[0].due, 7000000);
await assert.rejects(
  drain("a", async (x) => {
    push(x);
    throw Error("response lost");
  }),
);
await drain("a", push);
assert.equal(view(pull()).jobs[0].due, 4000000);
assert.throws(() => push({ ...pay, id: "late" }), /conflict/i);
let prev = server.handle(b, { action: "preview", snapshot: imported.snapshot });
assert.equal(view(prev.book).jobs[0].due, 7000000);
assert.equal(view(pull()).jobs[0].due, 4000000);
let restored = server.handle(b, {
  action: "restore",
  id: "recovery",
  rev: pull().rev,
  approved: true,
  snapshot: imported.snapshot,
});
assert.equal(view(pull()).jobs[0].due, 7000000);
assert.equal(
  view(server.handle(b, { action: "preview", snapshot: restored.before }).book)
    .jobs[0].due,
  4000000,
);
let g = apply(
  migrate(business("v3:personal", "Other", "Services", "NGN", "UTC", "en-US")),
  { ...d, id: "g2", customer: "Lola" },
);
let merge = {
  action: "merge",
  id: "merge1",
  rev: pull().rev,
  approved: true,
  data: backup(g),
};
let combined = server.handle(a, merge);
assert.equal(view(combined.book).jobs.length, 2);
assert.equal(view(combined.book).groups.NGN.due, 14000000);
assert.deepEqual(server.handle(a, merge), combined);
assert.throws(() =>
  server.handle(a, { ...merge, id: "again", rev: pull().rev }),
);
assert.equal(view(pull()).jobs.length, 2);
server.handle(a, {
  action: "revoke",
  device: server.handle(b, { action: "sessions" }).current,
});
assert.throws(pull);
db.close();
console.log(
  "PASS SQLite import retry, scoped sessions, offline queue, response loss, conflict, restore preview, pre-restore snapshot, revoke",
);
