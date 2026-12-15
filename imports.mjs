import { unzipSync } from "fflate";
const check = (ok, message) => {
  if (!ok) throw Error(message);
};
let speech;
async function voice(file) {
  const ctx = new AudioContext({ sampleRate: 16000 });
  let buffer;
  try {
    buffer = await ctx.decodeAudioData(await file.arrayBuffer());
  } finally {
    await ctx.close();
  }
  check(buffer.duration <= 180, "Choose a voice note under three minutes.");
  const data = buffer.getChannelData(0);
  check(
    data.some((x) => Math.abs(x) > 0.01),
    "Audio is silent.",
  );
  const { pipeline, env } = await import("/tools/transformers.min.js");
  env.allowLocalModels = true;env.allowRemoteModels=false;env.localModelPath='/tools/';
  env.backends.onnx.wasm.wasmPaths = location.origin + "/tools/";
  env.backends.onnx.wasm.numThreads = 1;
  try {
    speech ??= pipeline(
      "automatic-speech-recognition",
      "Xenova/whisper-tiny.en",
      { dtype: "q8", device: "wasm" },
    );
    let result = await (
      await speech
    )(data, { chunk_length_s: 25, stride_length_s: 4 });
    return result.text.trim();
  } catch {
    speech = null;
    throw Error(
      "Voice model unavailable. Retry online or paste the transcript.",
    );
  }
}
async function pdf(bytes, scan) {
  const lib = await import("/tools/pdf.min.mjs");
  lib.GlobalWorkerOptions.workerSrc = "/tools/pdf.worker.min.mjs";
  const task = lib.getDocument({
    data: bytes,
    isEvalSupported: false,
    useSystemFonts: true,
    maxImageSize: 12000000,
    enableXfa: false,
  });
  let text = [];
  try {
    let doc = await task.promise;
    check(doc.numPages <= 12, "Split PDFs over 12 pages.");
    for (let i = 1; i <= doc.numPages; i++) {
      let page = await doc.getPage(i),
        items = (await page.getTextContent()).items,
        t = items
          .map((x) => (x.str || "") + (x.hasEOL ? "\n" : " "))
          .join("")
          .trim();
      if (!t) {
        let c = document.createElement("canvas"),
          v = page.getViewport({ scale: 1 });
        v = page.getViewport({
          scale: Math.min(2, 2200 / Math.max(v.width, v.height)),
        });
        c.width = v.width;
        c.height = v.height;
        await page.render({ canvasContext: c.getContext("2d"), viewport: v })
          .promise;
        let blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.84));
        t = await scan(blob);
      }
      text.push(t);
      page.cleanup();
    }
    return text.join("\n\f\n");
  } finally {
    await task.destroy();
  }
}
export async function readSource(file, scan) {
  check(
    file.size && file.size <= 10000000,
    "Choose a nonempty file under 10 MB.",
  );
  let ext = file.name.split(".").pop().toLowerCase(),
    buf = new Uint8Array(await file.arrayBuffer()),
    header = String.fromCharCode(...buf.slice(0, 16)),
    decode = (b) => new TextDecoder("utf-8", { fatal: true }).decode(b),
    text;
  if (/^(png|jpg|jpeg|webp)$/.test(ext)) return scan(file);
  if (ext === "pdf") {
    check(header.startsWith("%PDF-"), "Invalid PDF");
    text = await pdf(buf, scan);
  } else if (["txt", "csv", "md"].includes(ext)) text = decode(buf);
  else if (["docx", "zip"].includes(ext)) {
    check(header.startsWith("PK"), "Invalid archive");
    let count = 0;
    let docs = Object.values(
      unzipSync(buf, {
        filter: (x) => {
          if (
            ext === "docx"
              ? x.name !== "word/document.xml"
              : !x.name.endsWith(".txt")
          )
            return false;
          check(
            ++count === 1 && x.originalSize <= 1000000,
            "Use a single chat export under 1 MB.",
          );
          return true;
        },
      }),
    );
    check(docs.length === 1, "No chat or document found.");
    text = decode(docs[0]);
    if (ext === "docx") {
      check(!text.includes("<!DOCTYPE"), "Invalid document");
      let xml = new DOMParser().parseFromString(text, "application/xml");
      text = [...xml.getElementsByTagNameNS("*", "p")]
        .map((p) => p.textContent)
        .join("\n");
    }
  } else {
    check(
      /^(mp3|wav|m4a|ogg|opus|webm|aac|mp4)$/.test(ext) &&
        (/^(OggS|RIFF|ID3)|ftyp/.test(header) ||
          buf[0] === 255 ||
          buf[0] === 26),
      "Use a supported voice note, image, chat or document.",
    );
    text = await voice(file);
  }
  check(
    text.trim() && !text.includes("\0") && text.length <= 100000,
    "Use readable text up to 100,000 characters.",
  );
  return text;
}
