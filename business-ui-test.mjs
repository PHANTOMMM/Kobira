import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";

// Exercise source without touching the shared release artifact.
const { outputFiles } = await build({
  entryPoints: ["workspace.tsx"], bundle: true, write: false, jsx: "automatic",
  external: ["/tools/*"], loader: { ".webp": "dataurl" },
  define: { __KOBIRA_PUBLIC__: '""', "process.env.NODE_ENV": '"production"' },
});
const css = ["global", "studio", "desk", "finance", "catch"]
  .map(name => readFileSync(name + ".css", "utf8")).join("\n");
const browser = await chromium.launch({
  executablePath: await chrome.executablePath(),
  args: [...chrome.args, "--disable-gpu"],
});
const errors = [];
async function setup(preset, width) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, offline: true });
  page.on("pageerror", e => errors.push(e.message));
  page.setDefaultTimeout(8000);
  async function load() {
    await page.goto(pathToFileURL("README.md").href+"#my");
    await page.setContent('<!doctype html><div id="root"></div>');
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: outputFiles[0].text });
  }
  await load();
  const button = name => page.getByRole("button", { name, exact: true });
  const field = name => page.getByLabel(name, { exact: true });
  await field("Business name").fill("Orbit");
  await page.getByLabel("What do you do?").selectOption(preset);
  if (preset === "Something else") await field("Your work").fill("Translation");
  await button("Save settings").click();
  await field("Summary currency").waitFor();
  return { page, button, field, load };
}
try {
  const { page, button, field, load } = await setup("Client work", 360);
  const history = button("Records & corrections");
  assert.ok(await history.isVisible(), "direct dashboard history access");
  await button("Add expense").click();
  await field("Merchant or expense").fill("Travel");
  await field("Amount").fill("17");
  async function save() {
    await field("Confirm details").check();
    await button("Save all").click();
    await page.locator("dialog").waitFor({state:"hidden"});
  }
  await save();
  await history.click();
  await page.locator(".gjob").click();
  await button("Correct entry").click();
  await field("Amount").fill("19");
  await field("Reason").fill("Fare adjustment");
  await save();
  await page.reload();
  await load();
  await history.waitFor();
  const historyBox = await history.boundingBox();
  assert.ok(historyBox.y + historyBox.height <= (await page.locator("nav").boundingBox()).y, "history above dock");
  await history.click();
  await button("Correction history").click();
  await field("Search").fill("Fare adjustment");
  const rows = page.locator(".gjob");
  assert.equal(await rows.count(), 3);
  assert.match(await rows.first().innerText(), /19/);
  await rows.first().click();
  await button("View original").click();
  assert.match(await page.locator("dialog").innerText(), /17/);
  assert.equal(await button("Correct entry").count(), 0);
  await button("View replacement").click();
  assert.ok(await button("Correct entry").isVisible());
  await page.keyboard.press("Escape");
  await button("Today").click();
  for (const [preset, action, kind, extra] of [
    ["Client work", "Start project", "Order", "Add client"],
    ["Bookings", "Book appointment", "Booking", "View calendar"],
    ["Custom orders", "New order", "Order", "View deadlines"],
    ["Retail", "Record a sale", "Sale", "Add product"],
    ["Mixed", "New work", "Order", "Record a sale"],
    ["Something else", "New work", "Order", "Add client"],
  ]) {
    await page.locator("header button").first().click();
    await page.getByLabel("What do you do?").selectOption(preset);
    if (preset === "Something else") await field("Your work").fill("Translation");
    await button("Save settings").click();
    await page.locator("dialog").waitFor({state:"hidden"});
    for (const width of [1440,390,360]) {
      await page.setViewportSize({width,height:800});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
      const box = await button(action).boundingBox();
      const dock = await page.locator("nav").boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= (width < 400 ? dock.y : 800), `${preset} ${width} primary visible`);
    }
    assert.ok(await button(extra).isVisible(), `${preset} ${extra}`);
    if (!["Mixed","Retail"].includes(preset)) assert.equal(await button("Record a sale").count(),0);
    await button(action).click();
    assert.equal(await page.locator("dialog").getAttribute("data-sheet"),kind);
    if (kind === "Sale") assert.ok(await page.locator("dialog").getByText("Add product").isVisible());
    await page.keyboard.press("Escape");
    await button(extra).click();
    if (extra.startsWith("View")) {
      await page.getByRole("heading", {name:"Calendar", exact:true}).waitFor();
      assert.match(await page.locator("main").innerText(), /No upcoming|No scheduled/);
      if (preset === "Custom orders") assert.ok(await button("New order").isVisible());
      await button("Today").click();
    } else {
      assert.equal(await page.locator("dialog").getAttribute("data-sheet"), {"Add client":"Client","Add product":"Product","Record a sale":"Sale"}[extra]);
      await page.keyboard.press("Escape");
    }
    await button("Type").click();
    assert.doesNotMatch(await page.locator("dialog textarea").getAttribute("placeholder"), /dress/i);
    await page.keyboard.press("Escape");
    await button("Record payment").click();
    assert.ok(await page.locator("dialog").getByRole("button", {name: action, exact:true}).isVisible(), "empty payment offers relevant next step");
    await page.keyboard.press("Escape");
    if (preset === "Something else") assert.match(await page.locator(".worklist").innerText(), /Translation/);
    console.log("PASS", preset);
  }
  await page.context().close();
  assert.deepEqual(errors, []);
  console.log("PASS persisted correction history");
} finally { await browser.close(); }
