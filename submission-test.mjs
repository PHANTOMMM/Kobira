import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fx from "./fixture.json" with { type: "json" };
import { view } from "./global.mjs";
let b = await chromium.launch({
    executablePath: await chrome.executablePath(),
    args: chrome.args,
  }),
  ctx = await b.newContext({ viewport: { width: 360, height: 820 } }),
  p = await ctx.newPage();
p.setDefaultTimeout(4500);
let url = process.env.KOBIRA_URL || "file://" + process.cwd() + "/Kobira-3.html",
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
  snap = (key = "v3:studio") =>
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
p.setDefaultTimeout(18000);
try {
  await p.goto(url);
  await p
    .getByText("Continue as guest", { exact: true })
    .waitFor({ timeout: 4000 });
  await p.locator('a[href="#Service"]').first().click();
  await say(
    "Sarah ordered a wedding dress for 150k. She paid 80k today. I spent 25k on fabric.",
  );
  await save();
  let initial = await snap();
  await click("Catch up on missed records");
  await p.getByLabel("Messages").fill("Sarah sent 30k");
  await click("Add message");
  let inp = p.locator("dialog input[type=file]");
  await inp.setInputFiles({
    name: "invalid.png",
    mimeType: "image/png",
    buffer: Buffer.from("bad"),
  });
  await click("Retry");
  await click("Remove file");
  let files = [];
  for (let [name, label, total] of [
    ["transfer", "From Sarah", "Transfer NGN 30000"],
    ["receipt", "Fabric Store", "TOTAL NGN 25000"],
  ]) {
    let png = await p.evaluate(
      ([label, total, date]) => {
        let c = document.createElement("canvas");
        c.width = 980;
        c.height = 380;
        let g = c.getContext("2d");
        g.fillStyle = "white";
        g.fillRect(0, 0, 980, 380);
        g.fillStyle = "black";
        g.font = "48px Arial";
        [label, total, date].forEach((t, i) => g.fillText(t, 40, 80 + i * 105));
        return c.toDataURL().split(",")[1];
      },
      [label, total, initial.log[0].date],
    );
    files.push({
      name: name + ".png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
  }
  await inp.setInputFiles(files);
  await p.locator(".inboxReady").nth(2).waitFor({ timeout: 100000 });
  const docs = dialog.locator('article textarea');
  const originals = await docs.evaluateAll(els=>els.map(e=>e.value));
  await docs.nth(1).fill(`From Sarah\nTransfer NGN 20000\nRef: BANK-777\n${initial.log[0].date}`);
  await docs.nth(2).fill(`From Sarah\nTotal NGN 20000\nRef: BANK-777\n${initial.log[0].date}`);
  await click('Review items');
  await click('Keep as proof of payment');
  await dialog.getByText('Kept as proof, not a cost').waitFor();
  assert.deepEqual(await snap(),initial);
  await click('Edit sources');
  for(const i of [1,2]) await docs.nth(i).fill(originals[i]);
  await click("Review items");
  await p.locator(".reviewItem").first().waitFor();
  assert.equal(await p.locator(".reviewItem").count(), 2);
  assert.match(await dialog.innerText(),/Current balance: NGN 70,000/);
  await click("Link evidence");
  await dialog.evaluate((e) => (e.scrollTop = 0));
  await p.screenshot({ path: "inbox-phone.png", timeout: 45000 });
  await click("I verified receipt independently");
  await click("Approve selected items");
  await p.screenshot({ path: "catch-phone.png", timeout: 45000 });
  assert.deepEqual(await snap(), initial);
  await click("Save reviewed items");
  await dialog.waitFor({ state: "hidden" });
  let o = view(await snap()).jobs[0];
  assert.equal(o.due, 4000000);
  assert.equal(o.costs.NGN, 2500000);
  await p.locator(".gjob").filter({ hasText: "wedding dress" }).first().click();
  await click("Prepare reminder");
  assert.match(await dialog.locator("textarea").inputValue(), /40,000/);
  await p.screenshot({ path: "reminder-phone.png", timeout: 45000 });
  let two = await p.context().newPage();
  await two.goto(url + "#Service");
  await two.getByText("Type", { exact: true }).click();
  await two.locator("textarea").fill("Sarah paid 40k");
  for (let t of ["Check details", "Confirm details", "Save all"])
    await two.getByText(t, { exact: true }).click();
  await two.locator("dialog").waitFor({ state: "hidden" });
  await click("Copy");
  await dialog.getByText(/Balance settled/).waitFor();
  console.log(
    "PASS demo, invalid file retry/remove, two OCR images, one payment, one attachment, unchanged before approval, settled reminder blocked across tabs",
  );
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(-1550));
  throw e;
} finally {
  await b.close();
}