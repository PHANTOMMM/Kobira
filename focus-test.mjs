import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
let b = await chromium.launch({
  executablePath: await chrome.executablePath(),
  args: chrome.args,
});
try {
  assert(fs.existsSync("Kobira-3.html"), "missing website");
  let p = await b.newPage({
      viewport: { width: 360, height: 820 },
      hasTouch: true,
    }),
    errors = [];
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => {
    console.log(e);
    errors.push(String(e));
  });

  let click = (t) => p.getByText(t, { exact: true }).first().click(),
    see = (t) => p.getByText(t, { exact: true }).first().waitFor(),
    shot = async (name) => {
      await p.waitForTimeout(350);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name,
      );
      await p.screenshot({ timeout: 40000, path: name + ".png" });
    };
  await p.goto("file://" + process.cwd() + "/Kobira-3.html");
  console.log(
    "LanguageModel:",
    await p.evaluate(() => typeof window.LanguageModel),
  );
  await shot("focus-landing");
  await click("Client work");
  await see("Start project");
  assert(await p.locator(".horizon").count(), "missing dashboard summary");
  await p.goto("file://" + process.cwd() + "/Kobira-3.html");
  await click("Start clean");
  await p.getByLabel("Business name", { exact: true }).fill("Orbit");
  await click("Save settings");
  await see("Start project");
  assert.equal(await p.getByText("Stock", { exact: true }).count(), 0);
  await click("Speak");
  await see("What happened?");
  let say = async (t) => {
    await p.locator("textarea").fill(t);
    await click("Check details");
  };
  let confirm = async () => {
    await p.getByText("Confirm details", { exact: true }).click();
    await click("Save all");
    await p.locator("dialog").waitFor({ state: "hidden" });
  };
  await say(
    "Daniel approved an USD 800 website and paid USD 300. Final payment is due on delivery.",
  );
  await see("USD 500");
  await shot("focus-review");
  await confirm();
  await p.reload();
  await see("USD 500");
  await click("Type");
  await say("Book a GBP 500 shoot for Priya. She paid GBP 200.");
  await p.getByLabel("Delivery or booking date").fill("2027-01-30");
  await p.getByLabel("Time", { exact: true }).fill("11:30");
  await confirm();
  await click("Type");
  await say("I spent NGN 25,000 on materials");
  await confirm();
  await p
    .locator(".nativeRow")
    .filter({ hasText: "NGN" })
    .getByText("25,000", { exact: true })
    .waitFor();
  await see("GBP 300");
  await p.waitForTimeout(2800);
  await p.reload();
  await see("GBP 300");
  await p.evaluate(() => document.fonts.ready);
  assert(
    await p.evaluate(() => {
      let a = document.querySelector(".gactions").getBoundingClientRect();
      return (
        a.top >= 0 &&
        a.bottom < document.querySelector("nav").getBoundingClientRect().top
      );
    }),
  );
  await p.locator("[role=status]").waitFor({ state: "hidden" });
  await shot("focus-mobile");
  await p.setViewportSize({ width: 1340, height: 940 });
  await shot("focus-desktop");
  await p.getByLabel("Summary currency").selectOption("GBP");
  assert.equal(await p.locator(".headlineSum").innerText(), "300");
  await p.getByLabel("Summary currency").selectOption("NGN");
  assert.equal(await p.locator(".headlineSum").innerText(), "0");
  await p.locator(".headlineSum").click();
  await p.locator("dialog").waitFor();
  await p.getByLabel("Close", { exact: true }).click();
  console.log("PASS currency changes and detail sheet");
  await click("More");
  await click("Reports");
  await click("Converted estimate");
  await p.getByLabel("USD per GBP").fill("1.25");
  await p.getByLabel("USD per NGN").fill("0.001");
  await see("USD 875");
  await see("USD 25");
  await p.getByLabel("Close", { exact: true }).click();
  await click("Today");
  await click("Orbit");
  await p.getByLabel("What do you do?").selectOption("Mixed");
  await click("Save settings");
  await see("Record a sale");
  await click("Orbit");
  await p.getByLabel("What do you do?").selectOption("Client work");
  await click("Save settings");
  await see("Start project");
  await see("GBP 300");
  await see("USD 500");
  console.log("PASS reporting estimate and preset round trip");
  assert.deepEqual(errors, []);
  console.log(
    "PASS browser: setup, typed service, booking, expense and refresh",
  );
} finally {
  await b.close();
}
