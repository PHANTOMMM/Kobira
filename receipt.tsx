import { scannerData } from "./scanner.mjs";
import { useState, useEffect, useRef } from "react";
import { createWorker } from "tesseract.js";
import { amount, major, fmt, codes } from "./global.mjs";
import { day } from "./ledger.mjs";
export function Receipt({ s, events, onDraft, close }) {
  let [img, I] = useState(""),
    [msg, M] = useState(""),
    [a, A] = useState(null),
    [working, W] = useState(false),
    [raw, R] = useState(""),
    ref = useRef(null);
  useEffect(
    () => () => {
      ref.current?.terminate();
      if (img) URL.revokeObjectURL(img);
    },
    [img],
  );
  async function processFile(file) {
    if (!file) return;
    A(null);
    M("");
    R("");
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 3000000
    ) {
      M("Use a JPG, WebP or PNG under 3 MB.");
      return;
    }
    W(true);
    let url;
    try {
      let bitmap = await createImageBitmap(file);
      if (bitmap.width * bitmap.height > 12000000)
        throw Error("Image too large");
      bitmap.close();
      let image = URL.createObjectURL(file);
      I(image);
      let [worker, core, lang] = await scannerData();
      url = URL.createObjectURL(
        new Blob(
          [
            `const lang=Uint8Array.from(atob('${lang}'),x=>x.charCodeAt(0));const normalFetch=self.fetch.bind(self);self.fetch=(u,...args)=>String(u).endsWith('eng.traineddata.gz')?Promise.resolve(new Response(lang)):normalFetch(u,...args);`,
            atob(worker),
          ],
          { type: "text/javascript" },
        ),
      );
      let w = await createWorker("eng", 1, {
        langPath: "https://local.invalid/data",
        workerPath: url,
        workerBlobURL: false,
        corePath: "data:text/javascript;base64," + core + "#core.js",
        cacheMethod: "none",
        errorHandler: () => M("Could not read the image. Enter manually."),
      });
      ref.current = w;
      let {
        data: { text, confidence },
      } = await w.recognize(file);
      R(text);
      let merchant = text.trim().split("\n")[0],
        date = text.match(/\b\d{4}-\d\d-\d\d\b/)?.[0],
        value = text.match(
          /(?:^|\n)\s*(?:grand )?total\s*[: ]*(?:[A-Z]{3}|[$₦£€])?\s*([\d.,]+)/i,
        )?.[1],
        code =
          codes.find((c) => new RegExp("\\b" + c + "\\b", "i").test(text)) ||
          (text.includes("₦") ? "NGN" : "");
      let match = text.match(/(\d{1,2})[/.](\d{1,2})[/.](\d{4})/);
      if (!date && match) {
        let us =
          new Intl.DateTimeFormat(s.locale)
            .formatToParts(new Date())
            .find((p) => ["month", "day"].includes(p.type))?.type === "month";
        date = [
          match[3],
          match[us ? 1 : 2].padStart(2, "0"),
          match[us ? 2 : 1].padStart(2, "0"),
        ].join("-");
      }
      A({
        merchant,
        date: date || "",
        value: value || "",
        code,
        doc:
          text.match(/(?:reference|receipt|invoice)\s*#?\s*([\w-]+)/i)?.[1] ||
          "",
      });
      if (confidence < 90) M("Uncertain text. Double-check digits.");
    } catch {
      M("Cannot read this receipt. Enter manually.");
    } finally {
      W(false);
      ref.current?.terminate();
      ref.current = null;
      if (url) URL.revokeObjectURL(url);
    }
  }
  let n;
  try {
    n = amount(a.value, a.code, s.locale);
  } catch {}
  let matches = events
    .filter(
      (e) =>
        a &&
        ((a.doc && e.doc === a.doc) ||
          (e.amount === n && e.currency === a.code && e.date === a.date)),
    )
    .sort(
      (x, y) => Number(y.label === a.merchant) - Number(x.label === a.merchant),
    );
  return (
    <>
      <p>
        Local recognition. Check all digits. A screenshot is not proof of
        settlement.
      </p>
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={working}
        onChange={(e) => processFile(e.target.files[0])}
      />
      {img && (
        <img
          src={img}
          style={{ width: "100%", maxHeight: 190, objectFit: "contain" }}
          alt="Receipt"
        />
      )}
      {working && <p>Reading receipt…</p>}
      {a && (
        <>
          <label>
            Recognised lines (not stored)
            <textarea value={raw} onChange={(e) => R(e.target.value)} />
          </label>
          {Object.entries({
            merchant: "Merchant",
            date: "Receipt date",
            value: "Total",
            doc: "Document reference",
          }).map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                type={k === "date" ? "date" : "text"}
                value={a[k]}
                onChange={(e) => A({ ...a, [k]: e.target.value })}
              />
            </label>
          ))}
          <label>
            Currency
            <select
              value={a.code}
              onChange={(e) => A({ ...a, code: e.target.value })}
            >
              <option value="">Check currency</option>
              {s.accepted.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          {matches.map((e) => (
            <section key={e.id}>
              Possible match: {e.label} · {fmt(e.amount, e.currency, s.locale)}{" "}
              · {e.date} · {e.order || "Overhead"}
              <button
                className="wide outline"
                onClick={() =>
                  onDraft({
                    kind: "Attach",
                    target: e.id,
                    doc: a.doc,
                    description: a.merchant,
                    currency: e.currency,
                  })
                }
              >
                Attach to existing
              </button>
            </section>
          ))}
          <button
            className="primary wide"
            disabled={
              !n ||
              !a.merchant.trim() ||
              !a.date ||
              a.date > day(new Date(), s.zone) ||
              !s.accepted.includes(a.code)
            }
            onClick={() =>
              onDraft({
                kind: "Expense",
                description: a.merchant,
                value: major(n, a.code),
                date: a.date,
                currency: a.code,
                doc: a.doc,
              })
            }
          >
            {matches.length ? "Record separately" : "Review expense"}
          </button>
        </>
      )}
      <p role="alert">{msg}</p>
      <button
        onClick={() => onDraft({ kind: "Expense", currency: s.currency })}
      >
        Enter manually
      </button>
      <button onClick={close}>Cancel</button>
    </>
  );
}
