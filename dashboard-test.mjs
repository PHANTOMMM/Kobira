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
p.setDefaultTimeout(15000);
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
p.on("pageerror", (e) => console.log(e.message));
try {
  await p.goto(url + "#Service");
  await p.locator(".cash").waitFor();
  await say(fx.steps[0].say);
  await save();
  await p.locator(".payState").first().waitFor();
  assert.match(await p.locator(".cashPair").innerText(), /80,000/);
  assert.match(await p.locator(".net").innerText(), /50,000/);
  for (const width of [320, 1280, 390]) {
    await p.setViewportSize({ width, height: 844 });
    await p.evaluate(() => scrollTo(0, 0));
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow " + width,
    );
    if (process.env.SHOTS)
      await p.screenshot({
        path: process.env.SHOTS + "/flow" + width + ".png",
        timeout: 45000,
        fullPage: true,
      });
  }
  if (process.env.SHOTS) {
    await p
      .locator(".cash")
      .evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.screenshot({
      path: process.env.SHOTS + "/chart.png",
      timeout: 45000,
    });
  }
  await p.locator(".bars button").last().click();
  await dialog.getByText("fabric", { exact: false }).first().waitFor();
  await close();
  for (const opt of ["Monthly", "Daily", "Custom"]) await click(opt);
  await p.locator(".dates input").first().fill("2099-12-01");
  await p.locator(".cash [role=alert]").waitFor();
  await click("Weekly");
  await say("Sarah don pay 30k");
  await click("Why this match?");
  assert.match(await dialog.innerText(), /40,000/);
  await close();
  await p.locator('.gjob').first().click(); await close();
  await say('She don pay 8k');
  await dialog.getByText(/Did you mean Sarah/).waitFor();
  assert.equal(await dialog.getByText('Save all').count(),0);
  await close();
  await p.getByRole('button',{name:'Catch up on missed records'}).click();
  await dialog.getByLabel('Messages', {exact:true}).fill('Sarah don pay 30k');
  await click('Add message');
  await click('Review items');
  await click('Why this match?');
  const approve = dialog.getByText('Approve item',{exact:true});
  await approve.waitFor();
  assert(await approve.isDisabled());
  await dialog.getByLabel('I verified receipt independently').check();
  await approve.click();
  await dialog.getByText(/Before → After/).waitFor();
  assert.match(await dialog.innerText(), /40,000/);
  await click('Reject');
  await dialog.getByText(/Rejected/).first().waitFor();
  await close();
  await say('Sarah don pay');
  await dialog.getByText(/How much did you receive/).first().waitFor();
  await dialog.getByLabel('Amount',{exact:true}).fill('30000');
  assert.doesNotMatch(await dialog.innerText(), /How much did you receive/);
  await close();
  await click("More");
  await p.getByRole("button", { name: "Reports", exact: true }).first().click();
  await p.locator(".reportBlock").waitFor();
  assert.match(await p.locator(".net").innerText(), /50,000/);
  console.log("PASS dashboard, drilldown, filters, payment preview, reports");
} finally {
  await b.close();
}
