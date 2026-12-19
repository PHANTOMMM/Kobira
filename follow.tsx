import { scannerData } from "./scanner.mjs";
import { createWorker } from "tesseract.js";
import { useState, useRef, useEffect } from "react";
import { readSource } from "./imports.mjs";
import { reconstruct } from "./threads.mjs";
import { view, amount, fmt } from "./global.mjs";
import { propose, reconcile, reviewBatch } from "./inbox.mjs";
async function scan(file) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 3000000
  )
    throw Error("Use JPG, PNG or WebP under 3 MB.");
  let bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (
    !{
      "image/png": bytes[0] === 137 && bytes[1] === 80,
      "image/jpeg": bytes[0] === 255 && bytes[1] === 216,
      "image/webp": String.fromCharCode(...bytes.slice(8)) === "WEBP",
    }[file.type]
  )
    throw Error("Check image type.");
  let b = await createImageBitmap(file),
    size = b.width * b.height;
  b.close();
  if (size > 12000000) throw Error("Image exceeds 12 megapixels.");
  let url, w;
  try {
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
    w = await createWorker("eng", 1, {
      langPath: "https://local.invalid/data",
      workerPath: url,
      workerBlobURL: false,
      corePath: "data:text/javascript;base64," + core + "#core.js",
      cacheMethod: "none",
      errorHandler: () => void 0,
    });

    let {
      data: { text, confidence },
    } = await w.recognize(file);
    if (!text.trim()) throw Error("No text found.");
    return text.slice(0, 4000);
  } finally {
    await w?.terminate();
    if (url) URL.revokeObjectURL(url);
  }
}
export { DiscountReview, Reminder } from "./Reminder";
export function CatchUp({ s, d, close, save, busy }) {
  let [text, X] = useState(""),
    [src, F] = useState([]),
    [rawRows, R] = useState(() =>
      d.parts
        ? reconcile(
            s,
            d.parts.map((x, i) => ({
              ...x,
              sources: x.sources || [{ name: "Conversation " + (i + 1) }],
            })),
          )
        : null,
    ),
    [msg, M] = useState(""),
    chain = useRef(Promise.resolve()),
    v = view(s, d.date),
    money = (n, c) => fmt(n, c, s.locale);
  function update(id, fields) {
    F((list) => list.map((x) => (x.id === id ? { ...x, ...fields } : x)));
  }
  function read(x) {
    update(x.id, { state: "Reading…" });
    chain.current = chain.current.then(async () => {
      try {
        update(x.id, {
          text: await readSource(x.file, scan),
          state: "Ready",
          file: null,
          reason: "",
        });
      } catch (e) {
        update(x.id, { state: "Failed", reason: e.message });
      }
    });
  }
  function upload(files) {
    M("");
    if (files.length + src.filter((x) => x.image).length > 5)
      return M("Choose up to five files.");
    let added = files.map((file) => {
      const audio = /\.(mp3|wav|m4a|ogg|opus|webm|aac|mp4)$/i.test(file.name);
      return {
        name: file.name.slice(-95),
        document: !/\.(png|jpe?g|webp)$/i.test(file.name),
        id: crypto.randomUUID(),
        image: true,
        audio,
        state: audio ? "Voice note" : "Reading…",
        file,
      };
    });
    F([...src, ...added]);
    added.filter((x) => x.state === "Reading…").forEach(read);
  }
  const [checking, setChecking] = useState(false),
    [page, setPage] = useState(0);
  async function review() {
    setChecking(true);
    M("Checking sources…");
    try {
      let items = [];
      for (let x of src) {
        if (/\.pdf$/i.test(x.name) && x.document) {
          for (let text of x.text.split("\f")) {
            const page = { ...x, text, image: true };
            let doc = propose(s, page, d.date);
            items.push(
              ...(doc.kind === "Evidence"
                ? await reconstruct(s, page, d.date)
                : [doc]),
            );
          }
        } else items.push(...(await reconstruct(s, x, d.date)));
      }
      let results = reconcile(s, items);
      setPage(0);
      R(results);
      M("");
    } catch (e) {
      M(e.message);
    } finally {
      setChecking(false);
    }
  }
  useEffect(() => {
    if (d.incoming) {
      upload(d.incoming.files);
      X(d.incoming.text || "");
    }
  }, []);
  function edit(i, fields) {
    const changed = [
      "value",
      "date",
      "order",
      "currency",
      "description",
      "skip",
      "kind",
      "ambiguous",
    ].some((k) => k in fields);
    R(
      rawRows.map((row, j) => {
        const dependent =
          row.order &&
          (row.order === rawRows[i].order || row.order === fields.order);
        const x = changed && dependent ? { ...row, approved: false } : row;
        if (i !== j) return x;
        return {
          ...x,
          approved: false,
          ...(changed
            ? { received: false, separate: false, edited: true }
            : {}),
          ...fields,
        };
      }),
    );
  }
  if (!rawRows)
    return (
      <section className="follow">
        <p>
          Paste a conversation or add up to five files. Use WhatsApp TXT or ZIP,
          PDF, DOCX, CSV, photos or voice notes. Dates use day/month/year. Check
          amounts and dates before approval. Voice notes download an English
          model from Kobira on first use (about 65 MB). Files are read on this
          device. Only reviewed source names, notes and references are saved.
        </p>
        <label>
          Messages
          <textarea
            rows={3}
            value={text}
            maxLength={100000}
            onChange={(e) => X(e.target.value)}
          />
        </label>
        <div className="gline">
          <button
            disabled={!text.trim()}
            onClick={() => {
              F([
                ...src,
                {
                  name: "Message " + (src.length + 1),
                  text,
                  id: crypto.randomUUID(),
                  state: "Ready",
                },
              ]);
              X("");
            }}
          >
            Add message
          </button>
          <label className="upload">
            Add images, chats, documents or audio
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,.txt,.md,.csv,.pdf,.docx,.zip,.mp3,.ogg,.opus,.m4a,.mp4,.wav,.aac,.webm"
              onChange={(e) => {
                upload([...e.target.files]);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        {src.map((x) => (
          <article key={x.id}>
            <strong>{x.name}</strong>
            <small className={x.state === "Ready" ? "inboxReady" : ""}>
              {x.document ? "Local import" : x.image ? "Local OCR" : "Pasted"} ·{" "}
              {x.state} {x.reason}
            </small>
            {x.audio &&
              ["Voice note", "Waiting for Wi-Fi", "Failed"].includes(
                x.state,
              ) && (
                <>
                  <p>
                    Transcription may download about 65 MB. Audio stays on this
                    device. Keep this window open and resume manually when
                    ready.
                  </p>
                  <button onClick={() => read(x)}>
                    {x.state === "Failed" ? "Retry" : "Transcribe now"}
                  </button>
                  {x.state === "Voice note" && (
                    <button
                      onClick={() =>
                        update(x.id, { state: "Waiting for Wi-Fi" })
                      }
                    >
                      Wait for Wi-Fi
                    </button>
                  )}
                  <button
                    onClick={() =>
                      update(x.id, {
                        state: "Ready",
                        text: "",
                        file: null,
                        reason: "",
                      })
                    }
                  >
                    Enter manually
                  </button>
                </>
              )}
            {!x.audio && x.state === "Failed" && (
              <button onClick={() => read(x)}>Retry</button>
            )}
            {x.state === "Ready" && (
              <label>
                Check text
                <textarea
                  value={x.text}
                  onChange={(e) => update(x.id, { text: e.target.value })}
                />
              </label>
            )}
            <label>
              Note
              <input
                maxLength={120}
                value={x.note || ""}
                onChange={(e) => update(x.id, { note: e.target.value })}
              />
            </label>
            <button onClick={() => F(src.filter((y) => y !== x))}>
              {x.image ? "Remove file" : "Remove message"}
            </button>
          </article>
        ))}
        <p role="alert">{msg}</p>
        <button
          className="primary wide"
          disabled={
            checking ||
            !!text.trim() ||
            !src.length ||
            src.some((x) => x.state !== "Ready" || !x.text?.trim())
          }
          onClick={review}
        >
          Review items
        </button>
        <button onClick={close}>Cancel</button>
      </section>
    );
  const { rows, after, warning, draft } = reviewBatch(s, d, rawRows);
  const items = rows.filter((x) => !x.skip);
  function batchTotal(c, kind) {
    const n = items
      .filter((x) => x.currency === c && x.kind === kind)
      .reduce((sum, x) => sum + x.units, 0);
    return Number.isSafeInteger(n) && n <= 900000000000000
      ? money(n, c)
      : "Split this batch";
  }
  const approved = items.length > 0 && items.every((x) => x.approved);
  return (
    <section className="follow">
      <p>
        Check each item. A screenshot is not bank verification. Screenshot
        evidence is not verified. Check your account before approving a payment.
      </p>
      {rows.length > 30 && (
        <p>
          Review up to 30 entries per save. Split longer batches by editing
          sources.{" "}
          <button disabled={!page} onClick={() => setPage(page - 1)}>
            Previous
          </button>{" "}
          {page + 1} / {Math.ceil(rows.length / 30)}{" "}
          <button
            disabled={(page + 1) * 30 >= rows.length}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </p>
      )}
      {rows.slice(page * 30, page * 30 + 30).map((x, offset) => {
        const i = page * 30 + offset;
        const job = v.jobs.find((j) => j.id === x.order);
        const canApprove =
          x.units > 0 &&
          x.date &&
          !x.ambiguous &&
          (x.kind !== "Payment" || (x.received && x.proposed != null)) &&
          (x.kind === "Attach" ||
            x.separate ||
            !(x.matches?.length || x.related?.length));
        let set = (fields) => edit(i, fields);
        return (
          <article className="reviewItem" key={i}>
            <strong>
              {x.skip && x.kind !== "Evidence"
                ? "Rejected"
                : x.approved
                  ? "Approved · Not saved"
                  : x.status}
            </strong>
            <small>{x.sources.map((t) => t.name).join(" + ")}</small>
            {x.grouped && (
              <small>
                Possible duplicate · Grouped as one entry from{" "}
                {x.sources.length} sources. Check for separate transactions.
              </small>
            )}
            {x.kind === "Payment" && !x.skip && (
              <>
                <details className="catchWhy">
                  <summary>Why this match?</summary>
                  <small>
                    {x.edited
                      ? "Edited in review. Recheck against the source."
                      : x.reason}
                  </small>
                  {x.customer && (
                    <small>Customer in proposal: {x.customer}</small>
                  )}
                  {job && (
                    <small>
                      Selected order: {s.people[job.c]} · {job.description} ·{" "}
                      {job.currency}
                    </small>
                  )}
                  <small>
                    {x.units != null
                      ? money(x.units, x.currency)
                      : "Check amount"}{" "}
                    · {x.date || "Date needed"}
                    {x.ref && ` · Reference ${x.ref}`}
                  </small>
                  {job && job.currency !== x.currency && (
                    <small>
                      Currency mismatch. Check the source before changing
                      currency.
                    </small>
                  )}
                </details>
                {x.previous != null && (
                  <div className="catchBalance">
                    <small>
                      Previous balance: {money(x.previous, x.currency)}
                    </small>
                    <strong>
                      Proposed balance:{" "}
                      {x.proposed == null
                        ? "Check amount or currency"
                        : money(x.proposed, x.currency)}
                    </strong>
                  </div>
                )}
              </>
            )}
            {!x.skip && x.related?.length > 0 && (
              <small>
                Possible duplicate in this batch:{" "}
                {x.related.map((n) => rows[n].sources[0].name).join(", ")}
              </small>
            )}
            {!x.skip &&
              x.matches?.map((id) => {
                const e = v.active.find((t) => t.id === id);
                return (
                  <small key={id}>
                    Possible duplicate in records: {e.kind} · {e.label} ·{" "}
                    {e.date} · {money(e.amount, e.currency)}
                  </small>
                );
              })}
            {x.conflict && !x.skip && (
              <div>
                <p>
                  Reference {x.ref} appears on both a payment and a cost. Is it
                  the same transaction?
                </p>
                {x.paymentRow != null &&
                  !rows[x.paymentRow].skip &&
                  rows[x.paymentRow].currency === x.currency &&
                  rows[x.paymentRow].units === x.units && (
                    <button
                      onClick={() => {
                        R(
                          rawRows
                            .map((r) => ({ ...r, approved: false }))
                            .map((r, j) =>
                              j === x.paymentRow
                                ? {
                                    ...r,
                                    received: false,
                                    sources: [...r.sources, ...x.sources],
                                    status:
                                      "Both documents linked. Verify the payment.",
                                  }
                                : j === i
                                  ? {
                                      ...r,
                                      kind: "Evidence",
                                      skip: true,
                                      status: "Kept as proof, not a cost",
                                    }
                                  : r,
                            ),
                        );
                      }}
                    >
                      Keep as proof of payment
                    </button>
                  )}
                <button onClick={() => set({ skip: true })}>
                  Leave this entry out
                </button>
              </div>
            )}
            {x.kind === "Evidence" ? (
              <p>Not posted. Edit the source or enter it manually.</p>
            ) : (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={!x.skip}
                    onChange={() => set({ skip: !x.skip })}
                  />
                  Include {x.kind === "Attach" ? "evidence link" : x.kind}
                </label>
                {!x.skip && (
                  <>
                    {x.kind === "Payment" ? (
                      <label>
                        Order
                        <select
                          value={x.order || ""}
                          onChange={(e) =>
                            set({
                              order: e.target.value,
                              received: false,
                            })
                          }
                        >
                          <option value="">Choose order</option>
                          {v.jobs
                            .filter((j) => j.due)
                            .map((j) => (
                              <option key={j.id} value={j.id}>
                                {s.people[j.c]} · {j.description} ·{" "}
                                {money(j.due, j.currency)}
                              </option>
                            ))}
                        </select>
                        {v.jobs
                          .filter((j) => j.id === x.order)
                          .map((j) => (
                            <small key={j.id}>
                              Current balance: {money(j.due, j.currency)}
                            </small>
                          ))}
                      </label>
                    ) : (
                      <label>
                        Expense
                        <input
                          value={x.description || ""}
                          onChange={(e) => set({ description: e.target.value })}
                        />
                      </label>
                    )}
                    <div className="gline">
                      <label>
                        Amount
                        <input
                          value={x.value}
                          inputMode="decimal"
                          onChange={(e) =>
                            set({
                              value: e.target.value,
                              received: false,
                              separate: false,
                            })
                          }
                        />
                      </label>
                      <label>
                        Currency
                        <select
                          value={x.currency}
                          onChange={(e) =>
                            set({
                              currency: e.target.value,
                              received: false,
                              separate: false,
                            })
                          }
                        >
                          {s.accepted.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label>
                      Date
                      <input
                        type="date"
                        value={x.date}
                        onChange={(e) =>
                          set({
                            date: e.target.value,
                            received: false,
                            separate: false,
                          })
                        }
                      />
                    </label>
                    {x.ambiguous && (
                      <button onClick={() => set({ ambiguous: false })}>
                        Confirm currency
                      </button>
                    )}
                    {x.kind === "Payment" && (
                      <label>
                        <input
                          type="checkbox"
                          checked={!!x.received}
                          onChange={() => set({ received: !x.received })}
                        />
                        I verified receipt independently
                      </label>
                    )}
                    {x.kind !== "Payment" &&
                      x.matches?.map((id) => {
                        let e = v.expenses.find((t) => t.id === id);
                        if (
                          !e ||
                          e.amount !== x.units ||
                          e.currency !== x.currency
                        )
                          return null;
                        return (
                          <div key={id}>
                            <small>
                              {e.label} · {e.date} ·{" "}
                              {money(e.amount, e.currency)}
                            </small>
                            <button
                              onClick={() =>
                                set({ kind: "Attach", target: id })
                              }
                            >
                              {x.kind === "Attach" && x.target === id
                                ? "Linked"
                                : "Link evidence"}
                            </button>
                          </div>
                        );
                      })}
                    {(x.conflict ||
                      x.matches?.length > 0 ||
                      x.related?.length > 0) && (
                      <button
                        onClick={() =>
                          set({
                            kind: x.kind === "Attach" ? "Expense" : x.kind,
                            separate: true,
                          })
                        }
                      >
                        {x.separate
                          ? "Separate entry selected"
                          : "Record separately"}
                      </button>
                    )}
                    <div className="gline catchActions">
                      <button
                        onClick={(e) => {
                          set({ approved: false });
                          e.currentTarget
                            .closest("article")
                            .querySelector("select, input:not([type=checkbox])")
                            ?.focus();
                        }}
                      >
                        Edit
                      </button>
                      <button
                        disabled={!canApprove}
                        aria-pressed={!!x.approved}
                        onClick={() => set({ approved: !x.approved })}
                      >
                        {x.approved ? "Undo approval" : "Approve item"}
                      </button>
                      <button onClick={() => set({ skip: true })}>
                        Reject
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </article>
        );
      })}
      {after &&
        [...new Set(items.map((x) => x.currency))].map((c) => (
          <article key={c}>
            <strong>{c} · Before → After</strong>
            {[
              ["due", "Owed"],
              ["paid", "Collected today"],
              ["spent", "Spent today"],
            ].map(([k, label]) => (
              <small key={k}>
                {label}: {money(v.groups[c]?.[k] || 0, c)} →{" "}
                {money(after.groups[c]?.[k] || 0, c)}
              </small>
            ))}
            <small>
              Batch payments: {batchTotal(c, "Payment")} · Batch expenses:{" "}
              {batchTotal(c, "Expense")}
            </small>
            {items
              .filter(
                (x) =>
                  x.date !== d.date && x.currency === c && x.kind !== "Attach",
              )
              .map((x, i) => (
                <small key={i}>
                  {x.date} · {x.kind} {money(amount(x.value, c), c)}
                </small>
              ))}
          </article>
        ))}
      {warning && <p role="alert">{warning}</p>}
      <label>
        <input
          type="checkbox"
          checked={approved}
          disabled={!after || !!warning}
          onChange={() =>
            R(rawRows.map((x) => ({ ...x, approved: !x.skip && !approved })))
          }
        />
        Approve selected items
      </label>
      <button
        className="primary wide"
        disabled={busy || !approved || !after || !!warning}
        onClick={() => save(null, draft)}
      >
        Save reviewed items
      </button>
      {!d.parts && (
        <button
          onClick={() => {
            R(null);
          }}
        >
          Edit sources
        </button>
      )}
      <button onClick={close}>Cancel</button>
    </section>
  );
}
