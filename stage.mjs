import fs from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
const out = fs.mkdtempSync("../ship-") + "/kobira";
fs.mkdirSync(out + "/tools", { recursive: true });
let html = fs.readFileSync("Kobira-3.html", "utf8");
if (
  !html.includes("kobira-verified-session") ||
  /GOCSPX-|sbp_|sb_secret_/.test(html) ||
  Object.entries(process.env).some(
    ([k, v]) =>
      /KOBIRA|SUPABASE/.test(k) &&
      v.length > 25 &&
      !v.startsWith("sb_publishable_") &&
      html.includes(v),
  )
)
  throw Error("Unsafe or missing build");
import {splitScanner} from "./ocr-assets.mjs";
fs.writeFileSync(out + "/index.html", splitScanner(html,out));
for (let n of ["manifest.webmanifest", "sw.js"])
  fs.copyFileSync(n, out + "/" + n);
for (let n of ["pdf.min.mjs", "pdf.worker.min.mjs"])
  fs.copyFileSync(
    "node_modules/pdfjs-dist/legacy/build/" + n,
    out + "/tools/" + n,
  );
fs.copyFileSync(
  "node_modules/pdfjs-dist/LICENSE",
  out + "/tools/pdf-license.txt",
);
let tgz = "../voice-dist/huggingface-transformers-3.8.1.tgz";
fs.mkdirSync("../voice-dist", { recursive: true });
if (!fs.existsSync(tgz))
  execFileSync(
    "npm",
    ["pack", "@huggingface/transformers@3.8.1", "--ignore-scripts"],
    { cwd: "../voice-dist" },
  );
if (
  createHash("sha256").update(fs.readFileSync(tgz)).digest("hex") !==
  "207714c36765b87accfd9b7b0672c3505805af97140990e0d9f8ac6e3cd5471e"
)
  throw Error("Runtime checksum");
for (let n of [
  "transformers.min.js",
  "ort-wasm-simd-threaded.jsep.mjs",
  "ort-wasm-simd-threaded.jsep.wasm",
  "LICENSE",
])
  fs.writeFileSync(
    out + "/tools/" + n,
    execFileSync(
      "tar",
      ["xOzf", tgz, "package/" + (n === "LICENSE" ? "" : "dist/") + n],
      { maxBuffer: 30000000 },
    ),
  );
const model = out + "/tools/Xenova/whisper-tiny.en";
fs.mkdirSync(model + "/onnx", { recursive: true });
for (let line of fs.readFileSync("voice.sha256", "utf8").trim().split("\n")) {
  let [hash, n] = line.split(/\s+/);
  let f = "../whisper/" + n;
  if (!fs.existsSync(f)) {
    fs.mkdirSync("../whisper/onnx", { recursive: true });
    execFileSync("curl", [
      "-fsSL",
      "--max-filesize",
      "50000000",
      n === "LICENSE"
        ? "https://raw.githubusercontent.com/openai/whisper/main/LICENSE"
        : "https://huggingface.co/Xenova/whisper-tiny.en/resolve/main/" + n,
      "-o",
      f,
    ]);
  }
  if (createHash("sha256").update(fs.readFileSync(f)).digest("hex") !== hash)
    throw Error("Check model " + n);
  fs.copyFileSync(f, model + "/" + n);
}
const b = await chromium.launch({
  executablePath: await chrome.executablePath(),
  args: chrome.args,
});
try {
  let p = await b.newPage();
  for (let n of [192, 512])
    fs.writeFileSync(
      out + "/k" + n + ".png",
      Buffer.from(
        await p.evaluate((n) => {
          let c = document.createElement("canvas");
          c.width = c.height = n;
          let g = c.getContext("2d");
          g.scale(n / 100, n / 100);
          g.fillStyle = "#17263b";
          g.fillRect(0, 0, 100, 100);
          g.fillStyle = "white";
          g.font = "bold 69px sans-serif";
          g.fillText("K", 23, 75);
          g.fillStyle = "#efaa57";
          g.beginPath();
          g.arc(77, 70, 6, 0, Math.PI * 2);
          g.fill();
          return c.toDataURL().split(",")[1];
        }, n),
        "base64",
      ),
    );
} finally {
  await b.close();
}
console.log(out);
