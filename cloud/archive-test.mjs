import { seal, openArchive } from "./archive.mjs";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { business } from "../orders.mjs";
import { apply, migrate, backup } from "../global.mjs";
let s = migrate(
  business("v3:personal", "QA", "Services", "NGN", "UTC", "en-US"),
);
s = apply(s, {
  kind: "Order",
  description: "repair",
  customer: "Lola",
  value: "60000",
  deposit: "10000",
  key: s.key,
  currency: "NGN",
  id: "case",
  confirmed: true,
  rev: s.rev,
  date: "2026-12-01",
  expires: Date.now() + 50000,
});
let key = randomBytes(32),
  rows = [{ owner_id: crypto.randomUUID(), data: backup(s) }],
  file = seal(rows, key);
assert(!file.includes("Lola"));
assert.deepEqual(openArchive(file, key), rows);
assert.throws(() => openArchive(file, randomBytes(32)));
file[33] ^= 1;
assert.throws(() => openArchive(file, key));
console.log(
  "PASS encrypted business restore, wrong key and corruption refusal",
);
