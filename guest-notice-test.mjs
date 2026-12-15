import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { transformSync } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as ledger from "./global.mjs";
import * as merge from "./merge.mjs";

// Exercise the source without building the shared HTML or contacting auth.
const { code } = transformSync(readFileSync(new URL("./account.tsx", import.meta.url), "utf8"), {
  loader: "tsx", format: "cjs",
});
function load(browser, hooks = React, outbox = {}) {
  const modules = { react: hooks, "./global.mjs": ledger, "./merge.mjs": merge,
    "./cloud/browser": browser, "./outbox.mjs": outbox };
  const mod = {};
  new Function("module", "require", "React", "location", "navigator", code)(
    mod, (id) => modules[id], React, { protocol: "https:" }, { onLine: true },
  );
  return mod.exports;
}
const hosted = { hosted: true, SignIn: () => "Sign in" };
const { Login } = load(hosted);
const notice = renderToStaticMarkup(React.createElement(Login, { prompt: true }));
assert.match(notice, /only on this device/i);
assert.match(notice, /preview.*approve.*verif/i);
assert.match(notice, /Sign in/);
assert.match(notice, /Not now/);
assert.equal(renderToStaticMarkup(React.createElement(Login)), "Sign in");

// Step through account actions with a local hook store, no sync timers.
function screen(browser, guest) {
  const slots = [], effects = [];
  let index;
  const hooks = {
    useState(initial) {
      const i = index++;
      if (!(i in slots)) slots[i] = initial;
      return [slots[i], value => { slots[i] = value; }];
    },
    useEffect(effect) { effects.push(effect); },
  };
  const account = load(browser, hooks, {cache: async (_, update) => update({queue: []})});
  return {
    draw() { index = 0; return account.Account({ App: ({cloud}) => cloud.status }); },
    effects,
  };
}
const scope = "test-scope";
const response = book => ({ ok: true, json: async () => ({scope, book, snapshots: []}) });
const empty = screen({ ...hosted, cloudRequest: async () => response(null) });
empty.draw();
empty.effects[0]();
await new Promise(resolve => setImmediate(resolve));
const choices = renderToStaticMarkup(empty.draw());
assert.match(choices, /Preview guest import.*Start empty/);
