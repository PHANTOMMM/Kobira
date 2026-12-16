import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { restore, view } from "../global.mjs";
import { sql } from "./check.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
export function seal(rows, key) {
  let iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", key, iv),
    body = Buffer.concat([c.update(gzipSync(JSON.stringify(rows))), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]);
}
export function openArchive(file, key) {
  const d = createDecipheriv("aes-256-gcm", key, file.subarray(0, 12));
  d.setAuthTag(file.subarray(12, 28));
  let rows = JSON.parse(
    gunzipSync(Buffer.concat([d.update(file.subarray(28)), d.final()])),
  );
  if (!Array.isArray(rows)) throw Error("Invalid archive");
  const counted = rows.some(row => Object.hasOwn(row, "total"));
  const owners = new Set();
  for (const {owner_id} of rows) {
    const owner = typeof owner_id === 'string' && owner_id.trim().toLowerCase();
    if (!owner || owners.has(owner)) throw Error('Invalid archive owner');
    owners.add(owner);
  }
  for (let row of rows) {
    if (counted && row.total !== rows.length && row.total !== String(rows.length))
      throw Error("Incomplete archive");
    let copy = restore(row.data, "v3:personal");
    view(copy);
  }
  return rows;
}
async function daily() {
  process.umask(0o077);
  const root = new URL("../../private-archives/", import.meta.url).pathname,
    secret = new URL("../../.recovery-key", import.meta.url).pathname;
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  let files = fs
    .readdirSync(root)
    .filter((n) => /^\d{4}-\d\d-\d\dT[0-9-]+\.kb$/.test(n))
    .sort();
  if (!files.length && !fs.existsSync(secret))
    fs.writeFileSync(secret, randomBytes(32), { flag: "wx", mode: 0o600 });
  let key = fs.readFileSync(secret);
  if (files.length) openArchive(fs.readFileSync(root + files.at(-1)), key);
  const rows = await sql(
    "select distinct on (owner_id) owner_id,revision,snapshot,data,count(*) over() as total from (select distinct on(owner_id) owner_id,revision,snapshot,data from kobira.versions order by owner_id,seq desc) latest order by owner_id",
  );
  if (!Array.isArray(rows) || rows.length !== Number(rows[0]?.total ?? 0))
    throw Error("Incomplete read");
  let now = new Date().toISOString(),
    target = root + now.replace(/[:.Z]/g, "-") + ".kb";
  let bytes = seal(rows, key);
  if (bytes.length > 20000000) throw Error("Archive too large");
  fs.writeFileSync(target + ".tmp", bytes, { flag: "wx" });
  let copy = openArchive(fs.readFileSync(target + ".tmp"), key);
  assert.deepEqual(copy, rows);
  fs.renameSync(target + ".tmp", target);
  console.log("Verified independent archive", now, "books:", copy.length);
  if (process.argv.includes("--retain-seven"))
    for (let name of files.slice(0, -6)) fs.unlinkSync(root + name);
}
if (process.argv[2] === "daily")
  daily().catch(() => {
    console.error("Archive failed. Review access, data and available space.");
    process.exitCode = 1;
  });
