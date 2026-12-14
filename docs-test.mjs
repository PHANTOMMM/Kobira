import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
let b = await chromium.launch({
  executablePath: await chrome.executablePath(),
  args: chrome.args,
});
try {
  let p = await b.newPage();
  p.setDefaultTimeout(18000);
  p.on("pageerror", (e) => console.log(e.message.slice(0, 160)));
  await p.goto("file://" + process.cwd() + "/Kobira-3.html#Service");
  let click = (t) => p.getByText(t, { exact: true }).first().click(),
    save = async () => {
      await click("Confirm details");
      await click("Save all");
      await p.locator("dialog").waitFor({ state: "hidden" });
    };
  await click("Type");
  await p
    .locator("textarea")
    .fill(
      "Rae ordered a coat for 20k. She paid 5k today. I spent 4500 on fabric.",
    );
  await click("Check details");
  await save();
  let snap = () =>
    p.evaluate(async () => {
      let db = await new Promise((r) => {
        let q = indexedDB.open("kobira-local-1");
        q.onsuccess = () => r(q.result);
      });
      return new Promise((r) => {
        let q = db.transaction("books").objectStore("books").get("v3:studio");
        q.onsuccess = () => r(q.result);
      });
    });
  let before = await snap();
  await click("coat");
  await click("Invoice");
  for (let i = 0; i < 2; i++) {
    let dl = p.waitForEvent("download");
    await click("Download PDF");
    let file = await dl;
    await file.saveAs("proof-invoice.pdf");
    assert(
      fs.readFileSync("proof-invoice.pdf").toString("ascii", 0, 4) === "%PDF",
    );
  }
  assert.deepEqual(await snap(), before);
  await p.getByLabel("Close", { exact: true }).click();
  let png = await p.evaluate(() => {
    let a = document.createElement("canvas");
    a.width = 960;
    a.height = 420;
    let c = a.getContext("2d");
    c.fillStyle = "white";
    c.fillRect(0, 0, 960, 420);
    c.fillStyle = "black";
    c.font = "52px Arial";
    [
      "Fabric Market",
      new Date().toLocaleDateString("sv-SE"),
      "TOTAL NGN 4500",
    ].forEach((t, i) => c.fillText(t, 50, 90 + 105 * i));
    return a.toDataURL().split(",")[1];
  });
  await click("Scan receipt");
  await p
    .locator("input[type=file]")
    .setInputFiles({
      name: "test.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
  await p.getByLabel("Merchant").waitFor({ timeout: 40000 });
  assert.equal(
    await p.getByLabel("Total", { exact: true }).inputValue(),
    "4500",
  );
  await click("Attach to existing");
  await save();
  let after = await snap();
  assert.equal(after.log.length, before.log.length + 1);
  assert.equal(after.log.at(-1).kind, "Attach");
  assert.equal(after.log.at(-1).amount, 0);
  console.log(
    "PASS PDF downloads unchanged journal and OCR attached to existing cost",
  );
} finally {
  await b.close();
}
