import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { transformSync } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as ledger from "./global.mjs";
import * as merge from "./merge.mjs";
import "fake-indexeddb/auto";
import { DatabaseSync } from "node:sqlite";
import { Vault } from "./vault.mjs";
import { business } from "./orders.mjs";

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

function button(node, label) {
  if (!React.isValidElement(node)) return;
  if (node.type === "button" && node.props.children === label) return node;
  return React.Children.toArray(node.props.children).map(child => button(child, label)).find(Boolean);
}
const db = new DatabaseSync(":memory:");
const vault = new Vault(db);
const owner = vault.issue("owner", "A"), other = vault.issue("other", "B");
let session = owner;
const ui = screen({ ...hosted, cloudRequest: async request => {
  const result = vault.handle(session, request);
  return { ok: true, json: async () => result };
} });
const click = label => button(ui.draw(), label).props.onClick();
const markup = () => renderToStaticMarkup(ui.draw());
const key = "v3:personal";
const initial = ledger.migrate(business(key, "Orbit", "Services", "USD", "UTC", "en-US"));
await ledger.readBook(key, () => initial);
ui.draw();
ui.effects[0]();
await new Promise(resolve => setImmediate(resolve));
const preview = "Preview guest import", approve = "Approve import and retain original";
await click(preview);
// Another guest tab records a sale while the account preview is open.
const latest = await ledger.readBook(key, book => ledger.apply(book, {
  key, id: "sale", confirmed: true, rev: book.rev, expires: Date.now() + 30000,
  date: "2026-12-14", kind: "Order", customer: "Nico", description: "campaign",
  value: "925", deposit: "375", currency: "USD",
}));
await click(approve);
assert.doesNotMatch(markup(), /Verified/);
assert.equal(vault.handle(owner, {action: "pull"}).book, null);
assert.match(markup(), /Guest records changed.*preview/i);
assert.ok(!button(ui.draw(), approve));
await click(preview);
assert.match(markup(), /Nico.*550/);
session = other;
await click(approve);
assert.match(markup(), /Wrong account/);
assert.equal(vault.handle(other, {action: "pull"}).book, null);
session = owner;
await click(approve);
assert.match(markup(), /Verified 2 entries in your account/);
assert.ok(button(ui.draw(), "Open records"));
assert.deepEqual(vault.handle(owner, {action: "pull"}).book, latest);
assert.deepEqual(await ledger.readBook(key), latest);
await click(preview);
await click(approve);
assert.match(markup(), /Shared history detected/);
assert.doesNotMatch(markup(), /Verified/);
db.close();
