import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
let b = await chromium.launch({
  executablePath: await chrome.executablePath(),
  args: chrome.args,
});
try {
  assert(fs.existsSync("Kobira.html"), "missing website");
  let p = await b.newPage({
      viewport: { width: 1440, height: 960 },
      hasTouch: true,
    }),
    errors = [];
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => errors.push(String(e)));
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
      await p.screenshot({ timeout:40000,path: name + ".png" });
    };
  await p.goto("file://" + process.cwd() + "/Kobira.html");
  await shot("landing");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("mobilelanding");
  await p.setViewportSize({ width: 1440, height: 960 });
  await click("Try the demo");
  await see("Tap to speak");
  await shot("today");
  await click("Type instead");
  await p
    .locator("textarea")
    .fill(
      "Mama T took five crates of eggs at six thousand each. She paid for three.",
    );
  await click("Check details");
  await see("₦12,000");
  await shot("review");
  await click("Save sale");
  await see("Record payment");
  await click("Record payment");
  await p.locator("dialog input").first().fill("5000");
  await click("Save payment");
  await see("₦7,000");
  await p.reload();
  await see("₦23,000");
  await shot("paid");
  await click("Type instead");
  await p.locator("textarea").fill("Mama T paid five");
  await click("Check details");
  await see("₦5,000");
  assert.equal(await p.getByText("Save payment", { exact: true }).count(), 0);
  await click("Discard");
  await click("Type instead");
  await p.locator("textarea").fill("How much does Mama T still owe?");
  await click("Check details");
  await see("How we got this");
  await click("Done");
  for (let width of [1440, 390, 360]) {
    await p.setViewportSize({ width, height: 844 });
    for (let t of [
      "Customers",
      "Stock",
      "History",
      "Daily summary",
      "Settings",
      "Today",
    ]) {
      if(width<800&&t==='Stock'){await click('More');await p.locator('dialog').getByText('Stock',{exact:true}).click()}
      else if(width<800&&['Today','History','Customers'].includes(t))await p.locator('.dock').getByText(({Today:'Home',History:'Records',Customers:'Customers'})[t],{exact:true}).click();
      else if (width < 800 && t === "Daily summary")
        await p.locator(".mobile.link").click();
      else if (width < 800 && t === "Settings")
        await p.locator('[aria-label="Shop settings"]').click();
      else await click(t);
      await shot(t + width);
      if (t === "Today" && width === 360)
        assert(
          await p.evaluate(
            () =>
              document.querySelector(".speak").getBoundingClientRect().bottom <
              document.querySelector(".dock").getBoundingClientRect().top,
          ),
          "Voice action obscured",
        );
    }
  }
  console.log(errors);
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await b.close();
}