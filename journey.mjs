import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fx from "./fixture.json" with { type: "json" };
import { view } from "./global.mjs";
let b = await chromium.launch({
    executablePath: await chrome.executablePath(),
    args: chrome.args,
  }),
  p = await b.newPage({ viewport: { width: 360, height: 820 } });
p.setDefaultTimeout(4500);
let url = "file://" + process.cwd() + "/Kobira-3.html",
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
try {
  await p.goto(url + "#Service");
  for (let i = 0; i < 3; i++) {
    if (i === 1) await p.reload();
    await say(fx.steps[i].say);
    if (i === 0) assert(!(await snap()));
    if (i === 2)
      await dialog.locator("button").filter({ hasText: "fabric ·" }).click();
    await save();
    let o = view(await snap()).jobs[0],
      x = fx.steps[i].afterConfirm;
    assert.deepEqual(
      [o.due, o.paid, o.amount, o.contribution, o.costs.NGN],
      [
        x.due,
        x.paid,
        x.orderValue,
        x.projectedContribution,
        x.recordedCosts,
      ].map((n) => n * 100),
    );
  }
  let before = await snap();
  await say(fx.steps[3].say);
  await dialog.getByText("NGN 25,000", { exact: true }).waitFor();
  await p.waitForTimeout(500);
  await p.screenshot({ path: "global-preview.png" });
  await click("Close preview");
  await close();
  await say(fx.steps[4].say);
  await dialog.getByText("NGN 40,000", { exact: true }).first().waitFor();
  await close();
  await say(fx.steps[5].say);
  assert.equal(await dialog.getByText("Save all").count(), 0);
  assert.deepEqual(await snap(), before);
  await close();
  console.log(
    "PASS six Sarah steps, saved totals, reload, no writes on preview/query/ambiguous",
  );
  await p.goto(url + "#Today");
  await p.getByText("Retail sample", { exact: true }).waitFor();
  await say("Mama T bought two bags of rice and paid for one");
  await click("Handed over now");
  await save();
  let v = view(await snap("v3:store"));
  assert.deepEqual([v.jobs[0].due, v.stock[1]], [7500000, 10]);
  assert.deepEqual(await snap(), before);
  console.log("PASS retail and service isolation, rice stock and debt");
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(-900));
  throw e;
} finally {
  await b.close();
}
