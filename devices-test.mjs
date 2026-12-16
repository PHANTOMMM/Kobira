import { Vault } from "./vault.mjs";
import { DatabaseSync } from "node:sqlite";
import { access } from "./access.mjs";
import { view } from "./global.mjs";
import assert from "node:assert/strict";
import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import fs from "node:fs";
let origin = "https://kobira.test",
  dir = fs.mkdtempSync(process.cwd() + "/devices-"),
  db = new DatabaseSync(dir + "/test.db"),
  vault = new Vault(db),
  handle = await access(db, { origin }),
  a = vault.issue("owner1", "A"),
  b = vault.issue("owner1", "B"),
  other = vault.issue("owner2", "Other"),
  contexts = [],
  offline = false;
async function device(id, token) {
  let ctx = await chromium.launchPersistentContext(dir + "/" + id, {
    args: chrome.args,
    executablePath: await chrome.executablePath(),
    viewport: { width: 375, height: 812 },
    serviceWorkers: "block",
  });
  contexts.push(ctx);
  let p = await ctx.newPage();
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => console.log(e.message));
  await ctx.route(origin + "/**", async (route) => {
    let req = route.request(),
      u = req.url();
    if (u === origin + "/")
      return route.fulfill({ path: "Kobira-3.html", contentType: "text/html" });
    if (offline && u.endsWith("/sync")) return route.abort();
    const res = await handle(
      new Request(u, {
        method: req.method(),
        headers: { origin, cookie: "__Host-session=" + token },
        body: req.postData() || undefined,
      }),
    );
    await route.fulfill({
      status: res.status,
      contentType: "application/json",
      body: await res.text(),
    });
  });
  return p;
}
let p,
  click = (t) => p.getByText(t, { exact: true }).first().click(),
  say = async (t) => {
    await click("Type");
    await p.locator("textarea").fill(t);
    for (let label of ["Check details", "Confirm details", "Save all"])
      await click(label);
    await p.locator("dialog").waitFor({ state: "hidden" });
  };
try {
  p = await device("A", a);
  await p.goto(origin + "/#my");
  await p.getByLabel("Business name", { exact: true }).fill("Orbit");
  await click("Save settings");
  await say("Nico approved a campaign for USD 925 and paid USD 375");
  await p.goto(origin + "/#account");
  await click("Preview guest import");
  await click("Approve import and retain original");
  await p.getByText(/Verified 2 entries in your account/).waitFor();
  await click("Open records");
  await p.getByText("USD 550", { exact: true }).waitFor();
  offline = true;
  await say("Nico sent USD 50");
  await p.getByText("USD 500", { exact: true }).waitFor();
  assert.equal(
    view(vault.handle(b, { action: "pull" }).book).jobs[0].due,
    55000,
  );
  await p.context().close();
  offline = false;
  p = await device("A", a);
  await p.goto(origin + "/#account");
  await p.getByText(/Account · Synced/).waitFor();
  assert.equal(
    view(vault.handle(b, { action: "pull" }).book).jobs[0].due,
    50000,
  );
  await p.context().close();
  p = await device("B", b);
  await p.goto(origin + "/#account");
  await p.getByText("USD 500", { exact: true }).waitFor();
  await p.getByText(/Account · Synced/).click();
  await click("Preview guest import");
  await p.getByText("No guest records found.").waitFor({ timeout: 2500 });
  await click("Open records");
  await p.getByText("USD 500", { exact: true }).waitFor();
  await p.screenshot({ path: dir + "/device-b.png", timeout: 45000 });
  await p.context().close();
  p = await device("A", a);
  await p.goto(origin + "/#account");
  await p.getByText(/Account · Synced/).waitFor();
  offline = true;
  await say("Nico sent USD 10");
  let base = vault.handle(b, { action: "pull" }).book;
  let d = {
    kind: "Payment",
    key: base.key,
    order: view(base).jobs[0].id,
    id: "concurrent",
    rev: base.rev,
    confirmed: true,
    value: "20",
    currency: "USD",
    date: view(base).jobs[0].date,
  };
  vault.handle(b, { action: "push", d, rev: d.rev, id: d.id });
  offline = false;
  await p.reload();
  await p.getByText("Latest server copy").waitFor();
  p.once("dialog", (q) => q.accept());
  await click("Archive pending copy and review latest");
  await p.getByText("Latest server copy").waitFor({ state: "hidden" });
  await click("Open records");
  await p.getByText("USD 480", { exact: true }).waitFor();
  assert.equal(
    view(vault.handle(b, { action: "pull" }).book).jobs[0].due,
    48000,
  );
  console.log(
    "PASS competing payment halted, explicit archive and server balance reloaded",
  );
  await p.context().close();
  // B has no retained guest copy. Keep its records open in a second tab.
  p = await device("B", b);
  await p.goto(origin + "/#account");
  await p.getByText("USD 480", { exact: true }).waitFor();
  const records = await p.context().newPage();
  await records.goto(origin + "/#account");
  const balance = records.getByText("USD 480", { exact: true });
  await balance.waitFor();
  await p.getByText(/Account · Synced/).click();
  await click("Active sessions");
  p.once("dialog", (q) => q.accept());
  await click("Sign out");
  await p.getByText(/^(Start clean|Sign in again)$/).first().waitFor();
  assert.throws(() => vault.handle(b, { action: "pull" }), /Sign in again/);
  const privateData = /Nico|Orbit|USD 480/;
  assert.doesNotMatch(await p.locator("body").innerText(), privateData);
  await p.goto(origin + "/#account");
  await p.getByText(/Sign in again/i).first().waitFor();
  assert.doesNotMatch(await p.locator("body").innerText(), privateData);
  await records.bringToFront();
  await balance.waitFor({ state: "hidden", timeout: 5000 });
  await records.getByText(/Sign in again/i).first().waitFor();
  assert.doesNotMatch(await records.locator("body").innerText(), privateData);
  console.log("PASS sign out revokes session and hides records across tabs");
  await p.context().close();
  p = await device("B", other);
  await p.goto(origin + "/#account");
  await p.getByText("No saved records").waitFor();
  assert(!/Nico|Orbit/.test(await p.locator("body").innerText()));
  console.log(
    "PASS isolated Chromium profiles via test sessions: guest import, unsent offline, restart replay, matching clean profile, different account denied",
  );
} catch (e) {
  if (p && !p.isClosed())
    console.log((await p.locator("body").innerText()).slice(-900));
  throw e;
} finally {
  for (let c of contexts) await c.close();
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
