import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { listen } from "./service.mjs";
import { request } from "node:http";
import { resolve } from "node:path";
let db = new DatabaseSync(":memory:"),
  socketPath = resolve("check-" + crypto.randomUUID() + ".sock"),
  server = await listen(db, { origin: "https://example.test" }, socketPath);
function get(path) {
  return new Promise((ok, no) =>
    request({ socketPath, path }, (res) => {
      let text = "";
      res.on("data", (x) => (text += x));
      res.on("end", () => ok([res.statusCode, text]));
    })
      .on("error", no)
      .end(),
  );
}
try {
  assert.match((await get("/"))[1], /<title>Kobira/);
  assert.equal((await get("/vault.mjs"))[0], 404);
  assert.equal((await get("/login"))[0], 503);
  assert.equal((await get("/callback?error=access_denied"))[0], 303);
  assert.deepEqual(JSON.parse((await get("/availability"))[1]), {
    enabled: false,
  });
  assert.match((await get("/sw.js"))[1], /caches.open/);
  console.log(
    "PASS HTTP shell, worker, denied source, disabled login, cancelled callback",
  );
} finally {
  server.close();
  db.close();
}
