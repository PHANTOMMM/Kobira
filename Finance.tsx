import { useState } from "react";
import { status } from "./finance.mjs";
export function Badge({ order, today }) {
  const label = status(order, today);
  return (
    <small className="payState" data-state={label}>
      {label}
    </small>
  );
}
export function Finance({
  data,
  period,
  setPeriod,
  day,
  setDay,
  from,
  to,
  setFrom,
  setTo,
  c,
  cs,
  choose,
  f,
  locale,
  inspect,
}) {
  const [focus, setFocus] = useState(null);
  const bars = data.bars || [],
    peak = Math.max(0, ...bars.flatMap((b) => [b.paid, b.spent]));
  const short = (d, opts = { month: "short", day: "numeric" }) =>
    new Date(d).toLocaleDateString(locale, { ...opts, timeZone: "UTC" });
  const label = (b) =>
    short(b.from) +
    (b.from.slice(0, 4) !== b.to.slice(0, 4) ? " " + b.from.slice(0, 4) : "") +
    (b.to === b.from ? "" : " to " + short(b.to)) +
    " " +
    b.to.slice(0, 4);
  const g = data.groups?.[c],
    selected = bars[focus] || null;
  const input = (title, value, set) => (
    <label>
      {title}
      <input type="date" value={value} onChange={(e) => set(e.target.value)} />
    </label>
  );
  return (
    <section className="cash" aria-label="Income versus expenses">
      <div className="gline">
        <h2>Cash flow</h2>
        {cs.length > 1 ? (
          <select
            aria-label="Chart currency"
            value={c}
            onChange={(e) => choose(e.target.value)}
          >
            {cs.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        ) : (
          <strong>{c}</strong>
        )}
      </div>
      <div className="periods">
        {["Daily", "Weekly", "Monthly", "Custom"].map((p) => (
          <button
            key={p}
            aria-pressed={p === period}
            onClick={() => setPeriod(p)}
          >
            {p}
          </button>
        ))}
      </div>
      <div className="dates">
        {period === "Custom" ? (
          <>
            {input("From", from, setFrom)}
            {input("To", to, setTo)}
          </>
        ) : (
          <>
            {input(
              period === "Daily"
                ? "Business date"
                : period === "Monthly"
                  ? "Month to"
                  : "Week ending",
              day,
              setDay,
            )}
            {g && period !== "Daily" && <small>{label(data)}</small>}
          </>
        )}
      </div>
      {data.error ? (
        <p role="alert">{data.error}</p>
      ) : (
        <>
          <div className="cashPair">
            {["Income", "Expenses"].map((k, i) => (
              <div key={k}>
                <span>{k}</span>
                <b>{f(i ? g.spent : g.paid, c).slice(4)}</b>
              </div>
            ))}
          </div>
          {peak ? (
            <>
              <div
                className="bars"
                onMouseLeave={() => setFocus(null)}
                onBlur={() => setFocus(null)}
              >
                {bars.map((b, i) => {
                  const text = `${label(b)}: income ${f(b.paid, c)}, expenses ${f(b.spent, c)}`;
                  return (
                    <button
                      key={b.from}
                      aria-label={text}
                      onFocus={() => setFocus(i)}
                      onMouseEnter={() => setFocus(i)}
                      onClick={() => inspect(b)}
                    >
                      <span>
                        {[b.paid, b.spent].map((n, j) => (
                          <i
                            key={j}
                            style={{
                              height: (100 * n) / peak + "%",
                              minHeight: n ? 2 : 0,
                            }}
                          />
                        ))}
                      </span>
                      {bars.length === 1
                        ? short(b.from)
                        : short(
                            b.from,
                            period === "Weekly"
                              ? { weekday: "short" }
                              : data.from.slice(0, 7) === data.to.slice(0, 7)
                                ? { day: "numeric" }
                                : { day: "numeric", month: "numeric" },
                          )}
                    </button>
                  );
                })}
              </div>
              <small aria-live="polite">
                {selected
                  ? `${label(selected)} · In ${f(selected.paid, c)} · Out ${f(selected.spent, c)}`
                  : "Select a bar to see the records."}
              </small>
            </>
          ) : (
            <p>
              No income or expenses for this period. Try another date or add
              records with Catch-Up.
            </p>
          )}
          {!!g.refunds && (
            <div className="gline">
              Refunds <b>{f(g.refunds, c)}</b>
            </div>
          )}
          <button className="net" onClick={() => inspect(data)}>
            Net cash flow <b>{f(data.net, c)} ↗</b>
          </button>
        </>
      )}
    </section>
  );
}
