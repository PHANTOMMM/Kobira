import assert from "node:assert/strict";
import { sql } from "./check.mjs";
import { sync } from "./sync.mjs";
import { business } from "../orders.mjs";
import { apply, migrate, backup, view, preview } from "../global.mjs";
const owner = crypto.randomUUID(),
  device = crypto.randomUUID(),
  other = crypto.randomUUID(),
  second = crypto.randomUUID();
const rpc = (id, session) => async (q) => {
  const json = Buffer.from(JSON.stringify(q)).toString("hex");
  let [row] = await sql(
    `select public.kobira_sync('${id}','${session}',convert_from(decode('${json}','hex'),'utf8')::jsonb) as result`,
  );
  return row.result;
};
const call = (q, id = owner, session = device) =>
  sync({ ...q, scope: id }, id, rpc(id, session));
try {
  let s = migrate(
    business("v3:personal", "Kobira QA", "Services", "NGN", "UTC", "en-US"),
  );
  const d = {
    key: s.key,
    id: "job",
    confirmed: true,
    rev: s.rev,
    expires: Date.now() + 60000,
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
  const req = {
    action: "import",
    id: "start",
    approved: true,
    data: backup(s),
    rev: 0,
  };
  let initial = await call(req);
  assert.equal(backup(initial.book), req.data);
  assert.deepEqual(await call(req), initial);
  const payment = {
    ...d,
    kind: "Payment",
    order: "job:0",
    id: "pay",
    rev: s.rev,
    value: "30000",
  };
  const push = { id: "pay", action: "push", d: payment, rev: s.rev };
  await assert.rejects(call({ ...push, d: { ...payment, confirmed: false } }));
  const receipt = await call(push);
  assert.deepEqual(await call(push), receipt);
  let b = await call({ action: "pull" }, owner, second);
  let job = view(b.book).jobs[0];
  assert.equal(job.due, 4000000);
  const { seal, openArchive } = await import("./archive.mjs");
  const { restore } = await import("../global.mjs");
  const key = crypto.getRandomValues(new Uint8Array(32));
  const source = await sql(
    `select owner_id,data from kobira.versions where owner_id='${owner}' order by seq desc limit 1`,
  );
  const recovered = restore(
    openArchive(seal(source, key), key)[0].data,
    "v3:personal",
  );
  assert.deepEqual(view(recovered), view(b.book));
  console.log("PASS isolated encrypted Postgres book recovery");
  assert.equal(job.costs.NGN, 2500000);
  assert.equal(preview(job, "15000").due, 2500000);
  assert.equal(b.snapshots.length, 2);
  assert.equal((await call({ action: "pull" }, other)).book, null);
  await assert.rejects(
    call({ action: "preview", snapshot: initial.snapshot }, other),
  );
  await assert.rejects(
    call({ ...push, id: "stale", d: { ...payment, id: "stale" } }),
    /conflict/,
  );
  const restored = await call({
    action: "restore",
    approved: true,
    id: "restore",
    rev: b.book.rev,
    snapshot: initial.snapshot,
  });
  assert.equal(view(restored.book).jobs[0].due, 7000000);
  assert.equal(
    view((await call({ action: "preview", snapshot: restored.before })).book)
      .jobs[0].due,
    4000000,
  );
  await call({ action: "revoke", device: second });
  await assert.rejects(call({ action: "pull" }, owner, second), /revoked/);
  console.log(
    "PASS real Postgres: import, payment retry, 40000 due, 25000 cost, isolation, conflict, restore 70000, prior 40000, revoke",
  );
} finally {
  const where = `where owner_id in ('${owner}','${other}')`;
  await sql(
    `with clean as (delete from kobira.versions ${where}) delete from kobira.devices ${where}`,
  );
  const [row] = await sql(
    `select (select count(*) from kobira.versions ${where})+(select count(*) from kobira.devices ${where}) as remaining`,
  );
  assert.equal(Number(row.remaining), 0);
  console.log("PASS test records removed");
}
