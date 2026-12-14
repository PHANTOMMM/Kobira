import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { access } from "./access.mjs";
const db = new DatabaseSync(":memory:"),
  origin = "https://example.test",
  handle = await access(db, { origin });
assert.equal((await handle(new Request(origin + "/login"))).status, 503);
assert.equal(
  (
    await handle(
      new Request(origin + "/sync", {
        method: "POST",
        headers: { origin },
        body: "{}",
      }),
    )
  ).status,
  401,
);
assert.equal(
  (
    await handle(
      new Request(origin + "/sync", {
        method: "POST",
        headers: { origin: "https://else.test" },
        body: "{}",
      }),
    )
  ).status,
  403,
);
assert.equal(
  (await handle(new Request(origin + "/callback?code=invalid"))).status,
  303,
);
console.log(
  "PASS unavailable provider, unauthorized, cross-origin rejection and expired callback",
);
