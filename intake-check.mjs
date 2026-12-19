import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import assert from "node:assert/strict";
import fs from "node:fs";
import { zipSync, strToU8 } from "fflate";
const b = await chromium.launch({
  executablePath: await chrome.executablePath(),
  args: chrome.args,
});
try {
  let p = await b.newPage({ viewport: { width: 360, height: 800 } });
  p.on("requestfailed", (r) =>
    console.log(new URL(r.url()).pathname.slice(0, 100), r.failure().errorText),
  );
  p.on("response", (r) => {
    if (r.status() >= 400)
      console.log(r.status(), new URL(r.url()).pathname.slice(0, 100));
  });
  let dir = process.argv[2];
  if (dir)
    await p.route("https://kobira.vercel.app/**", (r) => {
      let path = new URL(r.request().url()).pathname;
      return r.fulfill({ path: dir + (path === "/" ? "/index.html" : path) });
    });
  let click = (t) => p.getByText(t, { exact: true }).first().click();
  p.setDefaultTimeout(9500);
  p.on("pageerror", (e) => console.log(e.message.slice(0, 100)));
  await p.goto("https://kobira.vercel.app/");
  await p.locator('a[href="#Service"]').first().click();
  await click("Type");
  await p
    .locator("textarea")
    .fill(
      "Sarah ordered a wedding dress for 150k. She paid 80k today. I spent 25k on fabric.",
    );
  await click("Check details");
  await click("Confirm details");
  await click("Save all");
  await click("Type");
  await p.locator("textarea").fill("Sahra don wire me 30k");
  await click("Check details");
  await p.getByText(/Possible name match/).waitFor();
  await p.getByLabel("Follow up").fill("the wedding dress");
  await click("Update draft");
  await p.getByLabel("Follow up").fill("Actually make it 35k");
  await click("Update draft");
  await p.locator("dialog input").evaluateAll((nodes) => {
    if (!nodes.some((x) => x.value === "35000")) throw Error("wrong amount");
  });
  await p.getByLabel('Follow up').fill('cancel');
  await click('Update draft');
  await p.locator('dialog').waitFor({state:'hidden',timeout:3000});
  console.log('PASS fuzzy clarification, unsaved correction and cancellation');
  await click("Catch up on missed records");
  let doc = await PDFDocument.create();
  doc.addPage().drawText("Fuel Store TOTAL NGN 4500");
  await p.locator("dialog input[type=file]").setInputFiles([
    {
      name: "fuel.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await doc.save()),
    },
    {
      name: "chat.zip",
      mimeType: "application/zip",
      buffer: Buffer.from(
        zipSync({
          "Chat.txt": strToU8("14/12/2026, 10:11 - Sarah: I sent 30k"),
        }),
      ),
    },
    {
      name: "extra.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: Buffer.from(
        zipSync({
          "word/document.xml": strToU8(
            '<w:document xmlns:w="urn:test"><w:p>I spent 5k on transport</w:p></w:document>',
          ),
        }),
      ),
    },
  ]);
  try {
    await p.locator(".inboxReady").nth(2).waitFor();
  } catch (e) {
    console.log((await p.locator("dialog").innerText()).slice(-540));
    throw e;
  }
  await click("Review items");
  await p.locator(".reviewItem").nth(2).waitFor();
  console.log("PASS PDF, DOCX and zipped WhatsApp in one batch");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click("Edit sources");
  const voiceRequests = [];
  p.on("request", req => {
    if (/\/tools\/(transformers|Xenova\/)/.test(req.url())) voiceRequests.push(req.url());
  });
  await p.locator("dialog input[type=file]").setInputFiles({
    name: "broken.wav", mimeType: "audio/wav", buffer: Buffer.from("RIFFbroken"),
  });
  const note = p.locator("dialog article").filter({ hasText: "broken.wav" });
  await note.getByText("Wait for Wi-Fi").click();
  await note.getByText(/Waiting for Wi-Fi/).waitFor();
  assert.equal(voiceRequests.length, 0);
  await note.getByLabel("Note").fill("Customer order");
  await note.getByText("Transcribe now").click();
  await note.getByText(/Failed/).waitFor();
  await note.getByText("Retry", { exact: true }).click();
  await note.getByText(/Failed/).waitFor();
  assert.ok(await note.getByText("Enter manually").isVisible(), "Missing manual fallback after retry");
  assert.match(await note.innerText(), /65 MB/);
  await note.getByText("Enter manually").click();
  const review = p.getByText("Review items", { exact: true });
  assert.ok(await review.isDisabled());
  await note.getByLabel("Check text").fill("Sarah paid 30k");
  assert.ok(await review.isEnabled());
  assert.equal(await note.getByLabel("Note").inputValue(), "Customer order");
  assert.doesNotMatch(await note.innerText(), /Failed|decode audio/i);
  assert.equal(voiceRequests.length, 0);
  await note.getByText("Remove file").click();
  console.log("PASS voice deferral, decode failure, retry and manual recovery");
  console.log(
    "Voice runtime:",
    await p.evaluate(
      async () => typeof (await import("/tools/transformers.min.js")).pipeline,
    ),
  );
  if (process.env.VOICE) {
    const downloads=[];
    p.on('request',req=>{if(req.url().includes('/tools/Xenova/')) downloads.push(req.url())});
    await p
      .locator("dialog input[type=file]")
      .setInputFiles({
        name: "speech.wav",
        mimeType: "audio/wav",
        buffer: fs.readFileSync(process.env.VOICE),
      });
    await click('Wait for Wi-Fi');
    assert.equal(downloads.length,0);
    await click('Transcribe now');
    await p
      .locator("dialog article")
      .last()
      .getByText(/Ready|Failed/)
      .waitFor({ timeout: 135000 });
    let last = p.locator("dialog article").last();
    console.log((await last.innerText()).slice(0, 180));
    console.log((await last.locator("textarea").inputValue()).slice(0, 160));
  }
} finally {
  await b.close();
}
