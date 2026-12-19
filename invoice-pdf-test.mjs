// Run from web with node invoice-pdf-test.mjs (requires Poppler pdftotext).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";

const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: "tsx",
    contents: `
import {createRoot} from 'react-dom/client';
import {Invoice} from './invoice';
const root=createRoot(document.querySelector('dialog'));
window.renderInvoice=props=>root.render(<><div>Private controls</div><Invoice {...props}/></>);
document.querySelector('dialog').showModal();`,
  },
  jsx: "automatic",
  bundle: true,
  write: false,
});
const browser = await chromium.launch({
  executablePath: await chrome.executablePath(),
  args: chrome.args,
});
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 360, height: 720 },
  });
  page.setDefaultTimeout(18000);
  const css = ["global", "studio", "desk", "finance", "catch"]
    .map((n) => readFileSync(n + ".css", "utf8"))
    .join("\n");
  await page.setContent(
    `<style>${css}</style><div id="root"><div class="global"><main>Private records</main><dialog class="sheet" data-sheet="Invoice"></dialog></div></div>`,
  );
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const s = {
    name: "Sample Atelier",
    zone: "UTC",
    locale: "en-US",
    people: { c: "Rae Test" },
  };
  const o = {
    id: "TEST-47",
    c: "c",
    currency: "NGN",
    date: "2026-03-03",
    deadline: "2026-03-20",
    terms: "Bank transfer only",
    description: "Tailored jacket",
    quantity: 3,
    amount: 1234567,
    paid: 234567,
    due: 1000000,
    amended: true,
  };
  async function render(order) {
    await page.evaluate((props) => window.renderInvoice(props), {
      s,
      o: order,
    });
    await page.getByText(order.description, { exact: false }).first().waitFor();
  }
  async function download() {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page.getByText("Download PDF", { exact: true }).press("Enter"),
    ]);
    assert.equal(file.suggestedFilename(), "Invoice-TEST-47.pdf");
    return readFileSync(await file.path());
  }
  await render(o);
  const direct = await download();
  const print = await page.pdf({ format: "A4" });
  const long = {
    ...o,
    terms:
      o.terms +
      "\n" +
      "Additional terms and conditions.\n".repeat(48) +
      "Final clause",
  };
  await render(long);
  const multi = await download();
  await browser.close();
  async function inspect(bytes, count) {
    const doc = await PDFDocument.load(bytes);
    console.log(bytes.length, "bytes,", doc.getPageCount(), "pages");
    assert.equal(doc.getPageCount(), count);
    const text = execFileSync("pdftotext", ["-layout", "-", "-"], {
      input: bytes,
      encoding: "utf8",
    }).replace(/\s+/g, " ");
    for (const field of [
      s.name,
      s.people.c,
      o.id,
      o.date,
      o.deadline,
      o.terms,
      o.description,
      "AMENDED",
      "NGN 12,345.67",
      "NGN 2,345.67",
      "NGN 10,000.00",
    ])
      assert.ok(
        text.includes(field),
        `Missing ${field}: ${text.slice(0, 600)}`,
      );
    assert.doesNotMatch(text, /Private|Download PDF|Prepare reminder/);
    assert.match(text, /Tailored jacket\s+3\s+NGN 12,345.67/);
    assert.match(text, /Balance due\s+NGN 10,000.00/);
    return text;
  }
  await inspect(direct, 1);
  const printed = await inspect(print, 1);
  assert.match(printed, /Description\s+Qty\s+Amount/i);
  const extended = await inspect(multi, 2);
  assert.ok(extended.includes("Final clause"));
  assert.equal(extended.match(/Additional terms/g)?.length, 48);
} finally {
  await browser.close();
}
