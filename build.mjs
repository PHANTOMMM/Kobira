import { build } from "esbuild";
import fs from "node:fs";
let publishable = "";
if (process.argv.includes("--cloud")) {
  if (process.env.KOBIRA_PUBLISHABLE) {
    publishable = process.env.KOBIRA_PUBLISHABLE;
  } else {
    const res = await fetch(
      "https://api.supabase.com/v1/projects/uwyffutwnujutjndbpmo/api-keys?reveal=false",
      {
        headers: {
          Authorization: "Bearer " + process.env.KOBIRA_BACKEND_ACCESS_TOKEN,
        },
      },
    );
    if (!res.ok) throw Error("Missing public key access");
    publishable = (await res.json()).find(
      (k) => k.type === "publishable",
    )?.api_key;
  }
  if (!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(publishable))
    throw Error("Expected publishable key only");
}
let { outputFiles } = await build({
  entryPoints: [
    process.argv.includes("--legacy") ? "main.tsx" : "workspace.tsx",
  ],
  bundle: true,
  external: ["/tools/*"],
  write: false,
  jsx: "automatic",
  minify: true,
  loader: { ".webp": "dataurl" },
  define: {
    __KOBIRA_PUBLIC__: JSON.stringify(publishable),
    "process.env.NODE_ENV": '"production"',
  },
});
let font = fs.readFileSync(
  "node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  "base64",
);
const data = (path) => fs.readFileSync("node_modules/" + path, "base64");
const ocr = JSON.stringify([
  data("tesseract.js/dist/worker.min.js"),
  data("tesseract.js-core/tesseract-core-lstm.wasm.js"),
  data("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"),
]);
fs.writeFileSync(
  process.argv.includes("--legacy") ? "Kobira-legacy.html" : "Kobira-3.html",
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="manifest" href="/manifest.webmanifest"><title>Kobira | Run your business by conversation.</title><style>/*${fs.readFileSync("node_modules/@fontsource-variable/dm-sans/LICENSE", "utf8").replaceAll("*/", "* /")}*/@font-face{font-family:Jakarta;src:url(data:font/woff2;base64,${font});font-weight:200 800;font-display:swap}${process.argv.includes("--legacy") ? fs.readFileSync("style.css") + fs.readFileSync("remodel.css") : fs.readFileSync("global.css") + fs.readFileSync("studio.css") + fs.readFileSync("desk.css") + fs.readFileSync("finance.css") + fs.readFileSync("catch.css")}</style><body><div id="root"></div><script>window.ocr=${ocr};</script><script>${outputFiles[0].text.replaceAll("</script", "<\\/script")}</script></body></html>`,
);
