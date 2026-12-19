import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

import { view } from "./global.mjs";
let b = await chromium.launch({
    executablePath: await chrome.executablePath(),
    args: chrome.args,
  }),
  p = await b.newPage({ viewport: { width: 360, height: 820 } });
p.setDefaultTimeout(5500);
let url =
    process.env.KOBIRA_URL || "file://" + process.cwd() + "/Kobira-3.html",
  dialog = p.locator("dialog"),
  click = (t) => p.getByText(t, { exact: true }).first().click(),
  close = () => dialog.getByLabel("Close", { exact: true }).click(),
  say = async (t) => {
    await click("Type");
    await p.locator("textarea").fill(t);
    await click("Check details");
  },
  save = async () => {
    await click("Confirm details");
    await click("Save all");
    await dialog.waitFor({ state: "hidden" });
  },
  snap = (key = "v3:demo") =>
    p.evaluate(
      (key) =>
        new Promise((r) => {
          let q = indexedDB.open("kobira-local-1");
          q.onsuccess = () => {
            let a = q.result.transaction("books").objectStore("books").get(key);
            a.onsuccess = () => r(a.result);
          };
        }),
      key,
    );
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
try {
  await p.goto(url);
  await click("Try demo");
  await p.getByText("Saffron Studio", { exact: true }).waitFor();
  assert.ok(p.url().endsWith("#demo"));
  const base = await snap(),
    personal = await snap("v3:personal");
  const due = async () => view(await snap()).groups.NGN.due;
  assert.equal(await due(), 16700000);
  for (const width of [320, 390, 1280]) {
    await p.setViewportSize({ width, height: 844 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (width === 390 && process.env.DEMO_SHOT)
      await p.screenshot({ path: process.env.DEMO_SHOT });
  }
  await say("How much does Sarah owe?");
  assert.match(await dialog.innerText(), /70,000/);
  await close();
  assert.deepEqual(await snap(), base);
  await say("Sarah sent 30k");
  assert.deepEqual(await snap(), base);
  await save();
  assert.equal(await due(), 13700000);
  await p.reload();
  await p.locator(".cash").waitFor();
  assert.equal(await due(), 13700000);
  p.once("dialog", (d) => d.dismiss());
  await click("Reset demo");
  assert.equal(await due(), 13700000);
  p.once("dialog", (d) => d.accept());
  await Promise.all([p.waitForEvent("load"), click("Reset demo")]);
  await p.locator(".cash").waitFor();
  assert.equal(await due(), 16700000);
  assert.deepEqual(await snap("v3:personal"), personal);
  assert((await snap()).rev > base.rev);
  await say("Sarah sent 13457");
  assert.equal(await due(), 16700000);
  await save();
  assert.equal(view(await snap()).jobs[0].due, 5654300);
  await say("Ada bought 2 Hair bands paid 6000");
  await click("Handed over now");
  assert.deepEqual(view(await snap()).stock, [7, 14, 5]);
  await save();
  assert.deepEqual(view(await snap()).stock, [7, 12, 5]);
  assert.equal(await due(), 15354300);
  p.once("dialog", (d) => d.accept());
  await Promise.all([p.waitForEvent("load"), click("Reset demo")]);
  await p.locator(".cash").waitFor();
  assert.deepEqual(view(await snap()).stock, [7, 14, 5]);
  assert.equal(await due(), 16700000);
  assert.deepEqual(errors, []);
  console.log(
    "PASS registration-free demo, responsive widths, preview, saved payment, reload, cancel, reset and guest boundary",
  );
} finally {
  await b.close();
}
