import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: await chrome.executablePath(),
  args: chrome.args,
});
try {
  let p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(5000);
  await p.goto(process.argv[2] || "file://" + process.cwd() + "/Kobira-3.html");
  await p.evaluate(() => document.fonts.ready);
  assert(await p.locator(".score").count(), "missing voice landscape");
  for (let width of [1440, 390, 320, 720]) {
    await p.setViewportSize({ width, height: width > 900 ? 960 : 844 });
    await p.waitForTimeout(300);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.screenshot({ path: "studio" + width + ".png", timeout: 20000 });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".listen").focus();
  await p.keyboard.press("Enter");
  await p.getByText("Balance due", { exact: true }).waitFor();
  assert((await p.locator(".sampleDue strong").innerText()).includes("500"));
  await p.locator(".listen").tap();
  let c = await p.context().newCDPSession(p);
  for(let i=0;i<11;i++){await c.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:14,y:680-i*35}]});await p.waitForTimeout(35)}await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await p.waitForTimeout(300);
  assert(await p.evaluate(() => scrollY > 0));
  await p.getByText("Client work", { exact: true }).first().tap();
  await p.getByText("Start project", { exact: true }).waitFor();
  await p.screenshot({ path: "empty.png" });
  console.log(
    "PASS responsive landing, keyboard, touch toggle, scroll and sample workspace",
  );
} finally {
  await b.close();
}