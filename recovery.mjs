import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
import { restore, view } from "./global.mjs";
const base = fs.mkdtempSync(process.cwd() + "/recovery-"),
  url = "file://" + process.cwd() + "/Kobira-3.html",
  opts = {
    executablePath: await chrome.executablePath(),
    args: chrome.args,
    viewport: { width: 360, height: 820 },
    offline: true,
  };
let ctx;
async function open(id, route = "#my") {
  ctx = await chromium.launchPersistentContext(base + "/" + id, opts);
  ctx.setDefaultTimeout(7500);
  let p = await ctx.newPage();
  await p.goto(url + route);
  return p;
}
const click = (p, t) => p.getByText(t, { exact: true }).first().click(),
  draft = async (p) => {
    await click(p, "Type");
    await p
      .locator("textarea")
      .fill("Nico approved a campaign for USD 925 and paid USD 375");
    await click(p, "Check details");
    await click(p, "Confirm details");
  },
  snap = (p) =>
    p.evaluate(
      () =>
        new Promise((r) => {
          let q = indexedDB.open("kobira-local-1");
          q.onsuccess = () => {
            let a = q.result
              .transaction("books")
              .objectStore("books")
              .get("v3:personal");
            a.onsuccess = () => r(a.result);
          };
        }),
    );
try {
  let p = await open("one");
  await p.getByLabel("Business name", { exact: true }).fill("North");
  await click(p, "Save settings");
  await p.locator("dialog").waitFor({ state: "hidden" });
  let q = await ctx.newPage();
  await q.goto(url + "#my");
  await draft(q);
  await draft(p);
  await click(p, "Save all");
  await p.locator("dialog").waitFor({ state: "hidden" });
  let original = await snap(p);
  assert.equal(view(original).groups.USD.due, 55000);
  await click(q, "Save all");
  await q.getByText(/Not saved.*Records changed/).waitFor();
  assert.deepEqual(await snap(q), original);
  console.log("PASS concurrent stale tab rejected");
  await ctx.close();
  p = await open("one");
  await p.getByText("USD 550", { exact: true }).waitFor();
  assert.deepEqual(await snap(p), original);
  console.log("PASS persistent browser restart");
  await p.addStyleTag({
    content:
      "html{font-size:135%!important} button,input,small{font-size:1rem!important}",
  });
  await p.waitForTimeout(500);
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.screenshot({ path: "large-text.png" });
  await click(p, "More");
  await click(p, "Backups");
  let dl = p.waitForEvent("download");
  await click(p, "Download backup");
  let file = await dl;
  let path = base + "/export.json";
  await file.saveAs(path);
  assert.deepEqual(
    restore(fs.readFileSync(path, "utf8"), "v3:personal"),
    original,
  );
  await ctx.close();
  p = await open("two");
  await p.locator("input[type=file]").setInputFiles(path);
  await click(p, "Restore North");
  await p.getByText("USD 550", { exact: true }).waitFor();
  assert.deepEqual(await snap(p), original);
  console.log(
    "PASS offline narrow layout, download and restore into new profile",
  );
} finally {
  await ctx?.close();
  fs.rmSync(base, { recursive: true, force: true });
}
