import {useState} from 'react';
import {view, fmt} from './global.mjs';
import {reminder} from './inbox.mjs';
import {link} from './threads.mjs';
import {checkReminder} from './reminder-check.mjs';
export function Reminder({ s, o, load, close }) {
  let [tone, T] = useState("Friendly"),
    [phone, setPhone] = useState(""),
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
      const checked=checkReminder({book, fresh, id:o.id, text, phone, tone, channel:copy},m=>window.confirm(m));
      if(checked===null) return;
      if (copy === "wa" || copy === "email") {
        location.href = copy==="wa"?checked:link(copy, text);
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
        {book.people[o.c]} · {o.description} · Current balance:{" "}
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
          <label>International WhatsApp number
            <input type="tel" autoComplete="off" placeholder="+234…" maxLength={24} value={phone} onChange={e=>setPhone(e.target.value)}/>
          </label>
          <p>
            Confirm the number before opening WhatsApp. Nothing is sent automatically.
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
