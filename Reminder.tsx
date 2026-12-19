import {useState} from 'react';
import {view, fmt} from './global.mjs';
import {link} from './threads.mjs';
import {checkReminder, personalReminder as reminder} from './reminder-check.mjs';
export function DiscountReview({ o, p, locale }) {
  const confirmed = fmt(o.due, o.currency, locale);
  return (
    <div aria-live="polite">
      <p>Confirmed due: <strong>{confirmed}</strong></p>
      {p && <p>Shadow Mode · If discounted (not saved): <strong>{fmt(p.due, o.currency, locale)}</strong></p>}
      <p>Reminders still use {confirmed}. This preview does not change the order.</p>
    </div>
  );
}
export function Reminder({ s, o, load, close }) {
  const job = view(s).jobs.find(j => j.id === o?.id);
  if (!job?.due) return (
    <section className="follow">
      <p role="alert">Balance settled or unavailable. Nothing shared.</p>
      <button onClick={close}>Close</button>
    </section>
  );
  return <ReminderDraft key={JSON.stringify([s.key, job.id])} s={s} o={job} load={load} close={close} />;
}

function ReminderDraft({ s, o, load, close }) {
  let [tone, T] = useState("Friendly"),
    [phone, setPhone] = useState(""),
    [book, B] = useState(s),
    [text, X] = useState(() => reminder(s, o.id, tone)),
    [msg, M] = useState(""),
    [blocked, H] = useState(false);
  async function send(copy) {
    try {
      let fresh = await load();
      const checked = checkReminder(
        { book, fresh, id: o.id, text, phone, tone, channel: copy, personal: true },
        (m: string) => window.confirm(m),
        (current: string) => {
          X(current);
          B(fresh);
          M("Records changed. Review the refreshed message.");
        },
      );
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
  const job = view(book).jobs.find(j => j.id === o.id);
  return (
    <section className="follow">
      {!blocked && <small>
        {book.people[job.c]} · {job.description} · Current balance:{" "}
        {fmt(job.due, job.currency, book.locale)}{" "}
        {job.deadline && " · " + job.deadline}
      </small>}
      {!blocked && (
        <>
          <p>Shadow Mode discounts are not saved. This draft uses the confirmed balance.</p>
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
            <input type="tel" autoComplete="off" placeholder="+ country code and number" value={phone} onChange={e=>setPhone(e.target.value)}/>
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
