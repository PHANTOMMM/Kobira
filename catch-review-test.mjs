import assert from "node:assert/strict";
import { test } from "node:test";
import { business } from "./orders.mjs";
import { migrate, apply, view } from "./global.mjs";
import * as inbox from "./inbox.mjs";
const date = "2026-12-14";
const draft = {
  date,
  id: "sample",
  key: "test",
  expires: Date.now() + 60000,
  confirmed: true,
  kind: "Catch",
};
function order(s, id, customer = "Mira", currency = "NGN") {
  return apply(s, {
    ...draft,
    id,
    kind: "Order",
    description: id,
    customer,
    currency,
    value: "100",
    deposit: "0",
    costs: [],
    rev: s.rev,
  });
}
const base = migrate(
  business("test", "Test", "Services", "NGN", "Africa/Lagos", "en-NG"),
);
base.accepted.push("USD");
const s = order(base, "dress");
const photo = (book = s, name = "Mira", value = "40", ref = "TX-1") =>
  inbox.propose(
    book,
    {
      image: true,
      name: "proof.png",
      text: `From ${name}\nTransfer NGN ${value}\nRef: ${ref}\n${date}`,
    },
    date,
  );
test("no guessed order from a partial name, excessive amount or ambiguous jobs", () => {
  assert.equal(photo(s, "Mira Lake").order, undefined);
  assert.equal(photo(s, "Mira", "101").order, undefined);
  assert.equal(photo(order(s, "coat")).order, undefined);
  assert.equal(photo().order, "dress:0");
});

test("references across files and books flag changed amounts and orders", () => {
  const book = order(s, "hat", "Tara");
  const first = photo(book),
    second = photo(book, "Tara", "22", "tx-1");
  const rows = inbox.reconcile(book, [first, second]);
  assert.equal(rows.length, 2);
  assert.equal(rows[1].status, "Possible duplicate");
  const saved = apply(book, {
    ...draft,
    rev: book.rev,
    items: [{ ...first, received: true }],
  });
  assert.deepEqual(inbox.reconcile(saved, [second])[0].matches, [
    saved.log.at(-1).id,
  ]);
  assert.equal(
    inbox.reconcile(s, [photo(), photo(s, "Mira", "40", "tx-1")]).length,
    1,
  );
});
test("previews run in order, never verify receipt or mutate the book", () => {
  const before = structuredClone(s);
  const rows = inbox.reconcile(s, [
    photo(),
    photo(s, "Mira", "20", "tx2"),
    {
      kind: "Expense",
      date,
      currency: "USD",
      value: "3",
      description: "fuel",
      sources: [{ name: "note" }],
    },
  ]);
  const review = inbox.reviewBatch(s, { ...draft, rev: s.rev }, rows);
  assert.equal(review.rows[1].previous, 6000);
  assert.equal(review.rows[1].proposed, 4000);
  assert.equal(review.after.groups.NGN.due, 4000);
  assert.equal(review.after.groups.USD.spent, 300);
  assert.match(review.warning, /verify/i);
  assert.equal(review.draft.items[0].received, undefined);
  assert.deepEqual(s, before);
  rows[0].skip = true;
  rows[1].received = true;
  const accepted = inbox.reviewBatch(s, { ...draft, rev: s.rev }, rows);
  assert.equal(accepted.warning, undefined);
  assert.equal(view(apply(s, accepted.draft)).jobs[0].due, 8000);
});

import { buildSync } from "esbuild";
import { createRequire } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
test("review explains each proposal and offers independent decisions before verification", () => {
  const { outputFiles } = buildSync({
    entryPoints: ["follow.tsx"],
    external: ["/tools/*"],
    bundle: true,
    write: false,
    platform: "node",
    packages: "external",
    jsx: "automatic",
    format: "cjs",
  });
  const module = { exports: {} };
  new Function("module", "require", outputFiles[0].text)(
    module,
    createRequire(import.meta.url),
  );
  const markup = renderToStaticMarkup(
    createElement(module.exports.CatchUp, {
      s,
      d: { ...draft, rev: s.rev, parts: [photo()] },
    }),
  );
  for (const label of [
    "Why this match?",
    "Mira",
    "TX-1",
    "Current balance:",
    "Previous balance",
    "Proposed balance",
    "Before → After",
    "Batch payments",
    "Batch expenses",
    "Approve item",
    "Reject",
    "Edit",
    "not verified",
  ])
    assert.ok(markup.includes(label), label);
  assert.match(markup, /disabled=""[^>]*>Save reviewed items/);
});

test("no substring matches for pasted payments or order hints", () => {
  const message = (text) => inbox.propose(s, { name: "chat", text }, date);
  assert.equal(message("Mira Lake paid NGN 40").order, undefined);
  assert.equal(message("Mira paid NGN 40 for the dress").order, "dress:0");
  assert.equal(message("Mira paid NGN 40 for the ress").order, undefined);
});
test("edited and rejected entries recheck references before posting", () => {
  const rows = inbox.reconcile(s, [photo(), photo(s, "Mira", "30", "TX-2")]);
  rows[1].value = "40";
  const check = () => inbox.reviewBatch(s, { ...draft, rev: s.rev }, rows);
  assert.match(check().warning, /duplicate/);
  rows[0].skip = true;
  assert.equal(check().rows[1].proposed, 6000);
  rows[1].value = "";
  assert.equal(check().after, undefined);
});

test("settled payment still surfaces by customer, amount and date without a reference", () => {
  const source = inbox.propose(
    s,
    { name: "chat", text: "Mira paid NGN 100" },
    date,
  );
  const paid = apply(s, {
    ...draft,
    rev: s.rev,
    items: [{ ...source, received: true }],
  });
  const repeat = inbox.propose(
    paid,
    { name: "chat again", text: "Mira paid NGN 100" },
    date,
  );
  assert.equal(repeat.order, undefined);
  assert.deepEqual(inbox.reconcile(paid, [repeat])[0].matches, [
    paid.log.at(-1).id,
  ]);
});

test("do not group a reference with conflicting dates or a different customer", () => {
  const proof = photo();
  const review = inbox.reconcile(s, [proof, { ...proof, date: "2026-12-13" }]);
  assert.equal(review.length, 2);
  assert.equal(review[0].status, "Possible duplicate");
});
