import { createWorker } from "tesseract.js";
import { useState, useRef, useEffect } from "react";
import { readSource } from "./imports.mjs";
import { link, reconstruct } from "./threads.mjs";
import { view, apply, amount, fmt, readBook } from "./global.mjs";
import { propose, reconcile, reminder } from "./inbox.mjs";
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
    let [worker, core, lang] = window.ocr;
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
export function Reminder({ s, o, load, close }) {
  let [tone, T] = useState("Friendly"),
    [book, B] = useState(s),
    [text, X] = useState(() => reminder(s, o.id, tone)),
    [msg, M] = useState(""),
    [blocked, H] = useState(false);
  async function send(copy) {
    try {
      let fresh = await load();
      if (!fresh) throw Error("Cannot check this balance.");
      let current = reminder(fresh, o.id, tone);
      if (fresh.rev !== book.rev) {
        X(current);
        B(fresh);
        M("Records changed. Review the refreshed message.");
        return;
      }
      if (copy === "wa" || copy === "email") {
        location.href = link(copy, text);
        M("Review the draft in your app. Delivery not verified.");
      } else if (copy) {
        await navigator.clipboard.writeText(text);
        M("Copied, not sent.");
      } else {
        await navigator.share({ text });
        M("Sharing opened. Delivery not verified.");
      }
    } catch (e) {
      if (e.name === "AbortError") return;
      if (e.message.includes("settled")) {
        H(true);
        X("");
      }
      M(e.message);
    }
  }
  return (
    <section className="follow">
      <small>
        {o.description} ·{" "}
        {fmt(
          view(book).jobs.find((j) => j.id === o.id).due,
          o.currency,
          s.locale,
        )}{" "}
        {o.deadline && " · " + o.deadline}
      </small>
      {!blocked && (
        <>
          <label>
            Tone
            <select
              value={tone}
              onChange={(e) => {
                T(e.target.value);
                X(reminder(book, o.id, e.target.value));
              }}
            >
              {["Friendly", "Professional", "Firm"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Review message
            <textarea
              rows={6}
              value={text}
              onChange={(e) => X(e.target.value)}
            />
          </label>
          <p>
            Only this message will be shared. Nothing is sent automatically.
          </p>
          <div className="gline">
            <button disabled={!text.trim()} onClick={() => send("wa")}>
              Send via WhatsApp
            </button>
            <button disabled={!text.trim()} onClick={() => send("email")}>
              Send via Email
            </button>
            {navigator.clipboard && (
              <button
                disabled={!text.trim()}
                className="primary"
                onClick={() => send(true)}
              >
                Copy
              </button>
            )}
            {navigator.share && (
              <button disabled={!text.trim()} onClick={() => send(false)}>
                Share
              </button>
            )}
          </div>
        </>
      )}
      <p role="alert">{msg}</p>
      <button onClick={close}>Cancel</button>
    </section>
  );
}
export function CatchUp({ s, d, close, save, busy }) {
  let [text, X] = useState(""),
    [src, F] = useState([]),
    [rows, R] = useState(
      d.parts
        ? reconcile(
            s,
            d.parts.map((x, i) => ({
              ...x,
              sources: [{ name: "Conversation " + (i + 1) }],
            })),
          )
        : null,
    ),
    [msg, M] = useState(""),
    [approved, A] = useState(false),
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
    let added = files.map((file) => ({
      name: file.name.slice(-95),
      document: !/\.(png|jpe?g|webp)$/i.test(file.name),
      id: crypto.randomUUID(),
      image: true,
      state: "Reading…",
      file,
    }));
    F([...src, ...added]);
    added.forEach(read);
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
    A(false);
    R(rows.map((x, j) => (i === j ? { ...x, ...fields } : x)));
  }
  if (!rows)
    return (
      <section className="follow">
        <p>
          Paste a conversation or add up to five files. Use WhatsApp TXT or ZIP,
          PDF, DOCX, CSV, photos or voice notes. Dates use day/month/year. Check
          amounts and dates before approval. Voice notes download an English
          model from Kobira on first use (about 65 MB). Files are read
          on this device. Only reviewed source names, notes and references are
          saved.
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
            {x.state === "Failed" && (
              <button onClick={() => read(x)}>Retry</button>
            )}
            {x.text && (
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
  let items = rows.filter((x) => !x.skip),
    { incoming, ...cleanDraft } = d,
    draft = { ...cleanDraft, items, confirmed: true },
    after,
    warning;
  try {
    after = view(apply(s, draft), d.date);
  } catch (e) {
    warning = e.message;
  }
  return (
    <section className="follow">
      <p>Check each item. A screenshot is not bank verification.</p>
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
        let set = (fields) => edit(i, fields);
        return (
          <article className="reviewItem" key={i}>
            <strong>{x.status}</strong>
            <small>{x.sources.map((t) => t.name).join(" + ")}</small>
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
                              currency: v.jobs.find(
                                (j) => j.id === e.target.value,
                              )?.currency,
                              received: false,
                            })
                          }
                        >
                          <option value="">Choose order</option>
                          {v.jobs
                            .filter((j) => j.due)
                            .map((j) => (
                              <option key={j.id} value={j.id}>
                                {s.people[j.c]} · {j.description}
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
                    {(x.matches?.length > 0 ||
                      warning?.includes("duplicate")) && (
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
          onChange={() => A(!approved)}
        />
        Approve selected items
      </label>
      <button
        className="primary wide"
        disabled={busy || !approved || !after}
        onClick={() => save(null, draft)}
      >
        Save reviewed items
      </button>
      {!d.parts && (
        <button
          onClick={() => {
            R(null);
            A(false);
          }}
        >
          Edit sources
        </button>
      )}
      <button onClick={close}>Cancel</button>
    </section>
  );
}
