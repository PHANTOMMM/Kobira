import {Finance,Badge} from "./Finance.tsx";
import {report} from "./finance.mjs";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Landing, Brand, Waves } from "./studio";
import {demoKey,seedDemo} from './demo.mjs';
import { day, demo } from "./ledger.mjs";
import { business } from "./orders.mjs";
import {
  apply,
  estimate,
  view,
  backup,
  restore,
  migrate,
  readBook,
  amount,
  major,
  fmt,
  codes,
  alerts,
  preview,
} from "./global.mjs";
import { understand } from "./language.mjs";
import {correctPayment, orderOptions} from './correction.mjs';
import {normal,similar} from './threads.mjs';
import {collect,takeShare} from './share.mjs';
import { Receipt } from "./receipt";
import { CatchUp, DiscountReview, Reminder } from "./follow";
import { Invoice } from "./invoice";
import {
  Globe2,
  Activity,
  ArrowDownLeft,
  ChartNoAxesColumn,
  Files,
  Wallet,
  ReceiptText,
  Calculator,
  Store,
  House,
  BriefcaseBusiness,
  Users,
  Menu,
  Mic,
  Keyboard,
  Plus,
  ChevronRight,
  ScanLine,
  X,
  Settings,
  CalendarDays,
  Boxes,
  ArrowUpRight,
} from "lucide-react";
const presets = {
  "Client work": ["Projects", "Clients", "Start project"],
  Bookings: ["Calendar", "Clients", "Book appointment"],
  Retail: ["Sales", "Stock", "Record a sale"],
  "Custom orders": ["Orders", "Clients", "New order"],
  Mixed: ["Work", "Customers", "New work"],
  "Something else": ["Work", "Clients", "New work"],
};
function download(t, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([t], { type: "application/json" }));
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
import { suggestedCurrency } from './region.mjs';
const uid = () => crypto.randomUUID(),
  defaults = (key: string) => {
    const { timeZone = "UTC", locale = "en-US" } = Intl.DateTimeFormat().resolvedOptions();
    const currency = key === "v3:personal" ? suggestedCurrency() : "NGN";
    return {
      ...migrate(business(key, "Untitled", "Services", currency, timeZone, locale)),
      accepted: [...new Set([currency, "USD", "GBP", "NGN", "EUR"])],
      voice: locale,
    };
  };
import {Account,Login,rpc} from './account';import {enqueue,cache} from './outbox.mjs';
function App({cloud=null}) {
  let [offer,Offer]=useState(false),[s, S] = useState(null),
    [d, D] = useState(null),
    [choice, setChoice] = useState(null),
    [page, P] = useState("Today"),
    [err, E] = useState(""),
    [note, N] = useState(""),
    [busy, B] = useState(false),
    [query, Q] = useState(""),
    [date, A] = useState(""),
    [period,setPeriod]=useState('Weekly'), [rangeStart,setStart]=useState(null), [end,setEnd]=useState(null),
    [tick, T] = useState(0),
    [route, R] = useState(location.hash),
    dialog = useRef(null),
    speech = useRef(null),
    generation = useRef(0);
  const key =
      route === "#demo" ? demoKey : route === "#Service"
        ? "v3:studio"
        : route === "#Today"
          ? "v3:store"
          : "v3:personal",
    personal = key === "v3:personal";
  const pending = useRef(null),
    recent = useRef(null);
  function stop() {
    pending.current?.abort();
    pending.current = null;
    let r = speech.current;
    speech.current = null;
    r?.abort();
  }
  function close() {
    stop();
    D(null);
    E("");
  }
  function go(p) {
    P(p);
    Q("");
    close();
    window.scrollTo(0, 0);
  }
  function start(book, kind, x = {}) {
    stop();
    E("");
    D({
      id: uid(),
      key: book.key,
      rev: book.rev,
      expires: Date.now() + 900000,
      date: day(new Date(), book.zone),
      currency: book.currency,
      costs: [],
      zone: book.zone,
      ...x,
      kind,
    });
  }
  function open(kind, x = {}) {
    start(s, kind, x);
  }
  useEffect(() => {
    let on = () => {
      S(null);
      go("Today");
      R(location.hash);
    };
    window.addEventListener("hashchange", on);
    window.addEventListener("pagehide", stop);
    let timer = setInterval(() => T((t) => t + 1), 30000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", on);
      stop();
    };
  }, []);
  useEffect(() => {
    let id = ++generation.current;
    if(cloud){S(cloud.book);A(day(new Date(),cloud.book.zone));return}
    if (!["#demo", "#Today", "#Service", "#my", "#new"].includes(route)) {
      document.getElementById(route.slice(1))?.scrollIntoView();
      return;
    }
    (async () => {
      let saved = key === demoKey ? await readBook(demoKey, cur => cur ?? seedDemo()) : await readBook(key),
        legacy = !saved && personal ? await readBook("personal") : null;
      if (generation.current !== id) return;
      let b = saved || defaults(key);
      if (!saved && !personal) {
        if (key === "v3:store")
          b = {
            ...b,
            ...demo(),
            currency: "NGN",
            original: "NGN",
            preset: "Retail",
            name: "Retail sample",
          };
        else b = { ...b, name: "Studio sample", currency: "NGN" };
      }
      S(b);
      A(day(new Date(), b.zone));
      if (legacy) start(b, "Migrate", { legacy });
      else if (!saved && personal)
        start(b, "Settings", { ...settings(b), name: "", initial: true });
      else if (saved && route === "#new")
        N("Existing business opened. Nothing was replaced.");
    })().catch((e) => E(e.message));
  }, [route,cloud?.book.rev]);
  useEffect(() => {
    if (d) {
      if (!dialog.current?.open) dialog.current?.showModal();
      dialog.current?.querySelector("#sheet-title")?.focus({preventScroll:true});
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [d?.id]);
  useEffect(() => {
    if (note) {
      let t = setTimeout(() => N(""), 2700);
      return () => clearTimeout(t);
    }
  }, [note]);
  function settings(b) {
    let {
      currency,
      accepted,
      preset,
      locale,
      zone,
      name,
      voice,
      compact,
      tools,
      custom,
    } = b;
    return {
      currency,
      accepted,
      preset,
      locale,
      zone,
      name,
      voice,
      compact,
      tools,
      custom,
    };
  }
  useEffect(()=>{if(!cloud&&personal&&s?.key===key&&!d&&route==='#my'&&s.name){let incoming=takeShare();if(incoming)open('Catch',{incoming})}},[d,s,route]);
  if(route==='#account'&&!cloud)return <Account defaults={defaults} App={App}/>;
  if (!cloud&&!["#demo", "#Today", "#Service", "#new", "#my"].includes(route))
    return <Landing />;
  if (!s || s.key !== key)
    return (
      <main>
        {err?<div role="alert">{err} <button onClick={()=>location.reload()}>Retry</button></div>:<div role="status"><progress/> Opening your records…</div>} <a href="#">Back</a>
      </main>
    );
  let today = day(new Date(), s.zone),
    v = view(s,today),
    [work, clients, cta] = presets[s.preset],
    retail = s.preset === "Retail",
    stock = retail || s.tools?.includes("Stock") || s.preset === "Mixed",
    primaryKind = retail ? "Sale" : s.preset === "Bookings" ? "Booking" : "Order",
    nav = ["Today", work, clients, "More"],
    flags = alerts(s, today),
    k = d?.kind,
    job = v.jobs.find((x) => x.id === d?.order),
    product = s.products[d?.product],
    f = (n, c = s.currency) => fmt(n, c, s.locale),
    name = (i) => s.people[i] || "Walk-in",
    code = d?.currency;
  function edit(x) {
    pending.current?.abort();
    pending.current = null;
    E("");
    D({ ...d, confirmed: false, ...x });
  }
  function speak() {
    let API = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!API) {
      open("Type");
      E("Speech unavailable. Type instead.");
      return;
    }
    open("Listening");
    let r = (speech.current = new API());
    r.lang = s.voice;
    r.onresult = (e) => {
      if (speech.current === r)
        open("Type", { text: e.results[0][0].transcript });
    };
    r.onend = r.onerror = () => {
      if (speech.current === r) {
        open("Type");
        E("No speech captured. Type or retry.");
      }
    };
    try {
      r.start();
      setTimeout(() => {
        if (speech.current === r) r.stop();
      }, 20000);
    } catch {
      r.onerror();
    }
  }
  function replay(o) {
    recent.current = { key, rev: s.rev, id: o.id, at: Date.now() };
    open("Replay", { order: o.id, currency: o.currency });
  }
  function choose(o) {
    return { order: o.id, c: o.c, customer: name(o.c), currency: o.currency };
  }
  function begin(x) {
    let { kind } = x;
    let ref = recent.current;
    if (
      kind === "Payment" &&
      (x.contextual || /^(she|he|they)$/i.test(x.customer || "")) &&
      ref?.key === key &&
      ref.rev === s.rev &&
      Date.now() - ref.at < 60000
    ) {
      let previous = v.jobs.find((j) => j.id === ref.id);
      if (previous?.due) {
        x.customer=undefined;
        x.recentOrder=previous.id;
        x.question=`Did you mean ${name(previous.c)} · ${previous.description}? Select the order to confirm.`;
      }
    }
    if (kind === "Sale" && x.product != null) {
      let p = s.products[x.product];
      x.currency = p.currency || s.original;
    }
    if (["Query", "Payment", "Preview", "Invoice", "Correct"].includes(kind)) {
      let who = x.customer?.trim().toLowerCase(),
        list = v.jobs.filter(
          (o) =>
            (!who ||
              name(o.c).toLowerCase() === who ||
              s.aliases?.[o.c]?.some((a) => a.toLowerCase() === who)) &&
            (kind !== "Payment" || o.due),
        );
      if (x.hint)
        list = list.filter((j) =>
          j.description.toLowerCase().includes(x.hint.toLowerCase()),
        );
      if (who && list.length === 1) {
        let o = list[0];
        if (
          x.explicitCode &&
          x.explicitCode !== o.currency &&
          !x.ambiguous &&
          kind === "Payment"
        )
          throw Error("Use Settle in another currency on the order.");
        Object.assign(x, choose(o));
      } else {if(!list.length&&who&&kind==='Payment'){list=v.jobs.filter(j=>j.due&&[name(j.c),...(s.aliases?.[j.c]||[])].some(n=>similar(who,n)));if(list.length)x.suggestion=true}x.choices = list.map((o) => o.id);}
    }
    open(kind, x);
  }
  async function save(change = null, approved = d) {
    if (busy) return;
    B(true);
    try {
      if(cloud&&change)throw Error('Use account recovery.');
      let fresh = cloud?await enqueue(cloud.scope,s,approved):await readBook(key, (cur) => {
        if (cur && cur.rev !== s.rev && !cur.ops?.includes(d.id))
          throw Error("Records changed. Reload and review again.");
        if (change) {
          if (cur) throw Error("Restore only to an empty business.");
          return change;
        }
        return apply(cur || s, approved);
      });
      if(cloud)cloud.changed(fresh);else if(personal&&!s.log.length&&fresh.log.length)Offer(true);
      if (generation.current && key === fresh.key) {
        S(fresh);
        close();
        N(cloud?"Saved on this device. Waiting to sync.":"Saved");
        P("Today");
        window.scrollTo(0, 0);
      }
    } catch (e) {
      E("Not saved. " + e.message);
    } finally {
      B(false);
    }
  }
  let field = (label, key, type = "text", extra = {}) => (
      <label>
        {label}
        <input
          type={type}
          maxLength={130}
          value={d[key] ?? ""}
          onChange={(e) => edit({ [key]: e.target.value })}
          {...extra}
        />
      </label>
    ),
    select = (label, key, items, fn = null) => (
      <label>
        {label}
        <select
          value={d[key] ?? ""}
          onChange={(e) =>
            fn ? fn(e.target.value) : edit({ [key]: e.target.value })
          }
        >
          {items.map((a) => {
            let [id, t] = Array.isArray(a) ? a : [a, a];
            return (
              <option value={id} key={id}>
                {t}
              </option>
            );
          })}
        </select>
      </label>
    ),
    check = (label, key) => (
      <label className="check">
        <input
          type="checkbox"
          checked={!!d[key]}
          onChange={(e) => edit({ [key]: e.target.checked })}
        />
        {label}
      </label>
    ),
    button = (label, action, cls = "outline") => (
      <button className={cls} onClick={action}>
        {
          {
            "Record payment": <Wallet />,
            "Add expense": <ReceiptText />,
            "Catch up on missed records": <Files />,
            "Scan receipt": <ScanLine />,
            "Record a sale": <Store />,
            "What if everyone paid?": <Calculator />,
          }[label]
        }
        {label}
      </button>
    ),
    row = (label, x) => (
      <div className="gline">
        <span>{label}</span>
        <b>{x}</b>
      </div>
    );
  let currency = () => select("Currency", "currency", s.accepted),
    opts = v.jobs.map((o) => [
      o.id,
      `${name(o.c)} · ${o.description} · ${o.date} · ${f(o.due, o.currency)} due`,
    ]),
    pick = (id) =>
      edit({ ...choose(v.jobs.find((j) => j.id === id)), allocations: {}, question: d.value ? undefined : d.kind === "Payment" ? "How much did you receive?" : undefined }),
    pickProduct = (i) => {
      let p = s.products[i];
      edit({
        product: i === "" ? undefined : +i,
        ...(k === "Sale" && p ? { currency: p.currency || s.original } : {}),
      });
    },
    catalog = () =>
      select(
        "Catalog item",
        "product",
        [
          ["", "Choose an item"],
          ...s.products.map((p, i) => [
            i,
            `${p.name} ${p.variant || ""} · ${f(p.price, p.currency || s.original)} / ${p.unit}`,
          ]),
        ],
        pickProduct,
      );
  function cards(list) {
    return list.map((o) => (
      <button key={o.id} className="gjob" onClick={() => replay(o)}>
        <span>
          <span aria-hidden="true" className="clientMark">
            {Array.from(name(o.c))[0]?.toUpperCase()}
          </span>
          <b className="jobtitle">{o.description}</b>
          <small>
            {name(o.c)} · {o.delivery || o.date} {o.time} {o.time && o.zone}
            {o.deadline && ` · Payment due ${o.deadline}`}
          </small>
        </span>
        <span>
          <b>{f(o.due, o.currency)}</b>
          <Badge order={o} today={today}/>
        </span>
        <ChevronRight />
      </button>
    ));
  }
  function moneyPanel(groups) {
    return (
      <div className="native">
        <div className="gline">
          <b>{period} totals</b>
          <small>Owed includes all dates</small>
        </div>
        <div className="moneyKey" aria-hidden="true">
          <span>Currency</span>
          <span>Collected</span>
          <span>Spent</span>
          <span>Owed</span>
        </div>
        {Object.entries(
          Object.keys(groups).length
            ? groups
            : { [s.currency]: { paid: 0, spent: 0, due: 0 } },
        ).map(([c, g]) => (
          <button
            key={c}
            className="nativeRow"
            onClick={() => open("Breakdown", { currency: c })}
          >
            <span>
              <i aria-hidden="true" />
              {c}
            </span>
            {["paid", "spent", "due"].map((a, i) => (
              <span key={a}>
                <small>{["Collected", "Spent", "Owed"][i]}</small>
                <b>{f(g[a], c).slice(4)}</b>
              </span>
            ))}
          </button>
        ))}
      </div>
    );
  }
  const byOrder=new Map(v.jobs.map(o=>[o.id,o])),activeIds=new Set(v.active.map(e=>e.id));
  const byId = new Map(v.history.map(e => [e.id, e]));
  const reversals = new Map(v.history.filter(e => e.kind === "Reverse").map(e => [e.target, e]));
  const replacements = new Map(v.history.filter(e => e.kind !== "Reverse" && reversals.has(e.target) && byId.get(e.target)?.kind === e.kind).map(e => [e.target, e]));
  function records() {
    const corrections = page === "Correction history";
    const rows = v.history.filter(e => {
      const reversal = reversals.get(e.id);
      if (corrections && !reversal && e.kind !== "Reverse" && !replacements.has(e.target)) return false;
      const linked = byOrder.get(e.order);
      return [e.label, e.kind, e.date, e.reason, reversal?.reason, linked?.description,
        s.people[e.c ?? linked?.c], f(e.amount, e.currency)].join(" ").toLowerCase().includes(query.trim().toLowerCase());
    }).reverse();
    const other = corrections ? "All records" : "Correction history";
    return <>
      {button(other, () => go(corrections ? "Records" : other))}
      <p>{corrections ? "Originals, reversals and replacements are kept together in your records." : "Open an entry to review or correct it."}</p>
      {rows.length ? rows.map(event) : <p>{query ? "No matching records. Try a shorter search." : corrections ? "No corrections yet." : "No records yet. Confirm your first entry to see it here."}</p>}
    </>;
  }
  function event(e) {
    const linked=byOrder.get(e.order);
    return (
      <button
        key={e.id}
        className="gjob"
        onClick={() => open("Source", { target: e.id })}
      >
        <span>
          {e.label}
          <small>
            {e.kind === "Reverse" ? "Reversal" : e.kind} · {e.date}
            {linked && ` · ${name(linked.c)}`}
            {e.reason && ` · ${e.reason}`}
          </small>
        </span>
        <span><b>{f(e.amount, e.currency)}</b>
        {e.kind!=='Reverse'&&!activeIds.has(e.id)?<small>Reversed</small>:linked&&['Order','Booking','Sale','Payment'].includes(e.kind)&&<Badge order={linked} today={today}/>}</span>
        <ChevronRight />
      </button>
    );
  }
  const recorded = Object.keys(v.groups);
  const cs = [...new Set([s.currency, ...s.accepted, ...recorded])];
  const c = choice?.key === key && cs.includes(choice.code)
    ? choice.code
    : recorded.includes(s.currency) || !recorded.length ? s.currency : recorded[0];
  const data=report(v,c,period,date||today,rangeStart??today,end??today);
  const inRange=t=>t>=data.from&&t<=data.to;
  const chart=<Finance key={[period,c,date,rangeStart,end].join(':')} data={data} period={period} setPeriod={setPeriod} day={date||today} setDay={t=>A(t||today)} from={rangeStart??today} to={end??today} setFrom={setStart} setTo={setEnd} c={c} cs={cs} choose={code=>setChoice({key,code})} f={f} locale={s.locale} inspect={b=>open('Breakdown',{currency:c,from:b.from,to:b.to})}/>;
  function horizon() {
    const g = v.groups[c] || { due: 0, paid: 0, spent: 0 },
      money = (n) => f(n, c).slice(4),
      due = money(g.due),
      count = v.jobs.filter((j) => j.currency === c && j.due > 0).length;
    return (
      <div className="horizon">
        <div className="sun" />
        <Waves />
        <div className="summaryHead">
          <span>Outstanding balance</span>
          <select
            aria-label="Summary currency"
            value={c}
            onChange={(e) => setChoice({ key, code: e.target.value })}
          >
            {cs.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        </div>
        <button
          className="sumLink"
          onClick={() => open("Breakdown", { currency: c })}
        >
          <span
            className="headlineSum"
            style={{
              fontSize: `min(var(--heroSize), ${145 / Math.max(4, due.length)}cqw)`,
            }}
          >
            {due}
          </span>
          <ArrowUpRight />
        </button>
        <div className="subSum">
          {count
            ? `${count} unpaid ${count === 1 ? "balance" : "balances"} across all dates`
            : "No open balances in " + c}
        </div>
        <div className="gactions">
          <button className="primary" onClick={speak}>
            <Mic />
            Speak
          </button>
          <button onClick={() => open("Type")}>
            <Keyboard />
            Type
          </button>
          <button onClick={() => open("Manual")}>
            <Plus />
            Manual
          </button>
        </div>
      </div>
    );
  }
  function content() {
    let list = v.jobs.slice().reverse(),
      find = (t) => t.toLowerCase().includes(query.toLowerCase());
    if (page === "Today")
      return (
        <>
          <div className="skyline">
            {horizon()}
            <button className="catchNow" onClick={() => open(primaryKind)}>
              <Plus/><span>{cta}</span><ChevronRight/>
            </button>
            <button className="catchNow" onClick={() => go("Records")}><Files/><span>Records &amp; corrections</span><ChevronRight/></button>
            <button className="catchNow" aria-label="Catch up on missed records" onClick={()=>open("Catch")}><Files/><span>Catch up on missed records</span><ChevronRight/></button>
            <small>
              Voice may be processed by your browser’s service. Kobira doesn’t
              store audio.
            </small>
          </div>
          <div className="desk">
            {chart}
            {data.groups && Object.keys(data.groups).length>1 && moneyPanel(data.groups)}
            <div className="worklist">
              <div className="gline">
                <h2>{s.preset === "Something else" && typeof s.custom === "string" && s.custom.trim() || work}</h2>
                {button("View all", () => go(work))}
              </div>
              {list.length ? (
                cards(list.slice(0, 5))
              ) : (
                <p>
                  {retail && !s.products.length ? "Add a product before recording your first sale." : `Your confirmed ${work === "Calendar" ? "appointments" : work.toLowerCase()} will appear here.`}
                </p>
              )}
            </div>
          </div>
          <div className="gside">
            <h2>Quick actions</h2>
            {s.preset === "Bookings" && button("View calendar", () => go("Calendar"))}
            {s.preset === "Custom orders" && button("View deadlines", () => go("Calendar"))}
            {!retail && button("Add client", () => open("Client"))}
            {s.preset === "Mixed" && button("Book appointment", () => open("Booking"))}
            {button("Record payment", () => open("Payment"))}
            {button("Add expense", () => open("Expense"))}
            {button("Scan receipt", () => open("Scan"))}
            {stock && !retail && button("Record a sale", () => open("Sale"))}
            {stock && button("Add product", () => open("Product"))}
            {button("What if everyone paid?", () => open("Everyone"))}
            <h2 className="pulseTitle">
              <Activity /> Pulse
            </h2>
            {!flags.length && <p>No open alerts.</p>}
            {flags.map((a) => (
              <div key={a.id} className="gline">
                <button
                  onClick={() =>
                    a.order
                      ? replay(v.jobs.find((j) => j.id === a.order))
                      : a.target
                        ? open("Source", { target: a.target })
                        : go("Stock")
                  }
                >
                  {a.title}
                </button>
                <button
                  aria-label="Dismiss alert"
                  onClick={() =>
                    open("Dismiss", { target: a.id, description: a.title })
                  }
                >
                  <X />
                </button>
              </div>
            ))}
          </div>
        </>
      );
    if (page === "More")
      return (
        <div className="menuGrid">
          {[
            ...new Set([
              "Records",
              "Invoices",
              "Reports",
              "Clients",
              "Calendar",
              ...(stock ? ["Stock"] : []),
              "Settings",
              "Backups",
            ]),
          ].map((a) => (
            <button
              key={a}
              onClick={() =>
                a === "Settings"
                  ? open(a, settings(s))
                  : a === "Backups"
                    ? open(a)
                    : go(a)
              }
            >
              {a}
              <ArrowUpRight />
            </button>
          ))}
          <a href="#">Switch business</a>
        </div>
      );
    if (page === "Reports")
      return (
        <div>
          {chart}
          {!data.error&&<>{moneyPanel(data.groups)}
          {Object.entries(data.groups).map(([code,g])=><section className="reportBlock" key={code}><h3>{code}</h3>
          {(stock || g.sold > 0) && row('Gross sales',f(g.sold,code))}{row('Refunds',f(g.refunds,code))}{row('Overdue now',f(g.overdue,code))}</section>)}
          {button('Converted estimate',()=>open('Estimate',{rates:{},rateDate:data.to}))}
          <h3>Due or booked in this period</h3>
          {list.some(o=>inRange(o.delivery)||inRange(o.deadline))?cards(list.filter(o=>inRange(o.delivery)||inRange(o.deadline))):<p>No deadlines or bookings in this period.</p>}
          <h3>Transactions · {c}</h3>
          {v.active.some(e=>e.currency===c&&inRange(e.date))?v.active.filter(e=>e.currency===c&&inRange(e.date)).reverse().map(event):<p>No entries for this currency and period.</p>}
          </>}
        </div>
      );
    const calendar = page === "Calendar";
    const matches = list.filter(o => (!calendar || o.delivery || o.deadline) &&
      find(o.description + " " + name(o.c)));
    if (calendar) {
      const when = o => (o.delivery || o.deadline) + (o.time || "");
      matches.sort((a, b) => when(a).localeCompare(when(b)));
    }
    return (
      <div>
        <input
          type="search"
          placeholder="Search records"
          aria-label="Search"
          value={query}
          onChange={(e) => Q(e.target.value)}
        />
        {page === "Stock" ? (
          <>
            {button("Add product", () => open("Product"))}
            {s.products.map(
              (p, i) =>
                find(p.name) && (
                  <section key={i}>
                    <h3>
                      {p.name} {p.variant} · {v.stock[i]} {p.unit}
                    </h3>
                    {row("Unit price", f(p.price, p.currency || s.original))}
                    {button("Restock", () =>
                      open("Restock", {
                        product: i,
                        currency: p.currency || s.original,
                      }),
                    )}
                    {button("Edit product", () =>
                      open("Product", {
                        product: i,
                        description: p.name,
                        unit: p.unit,
                        variant: p.variant,
                        value: major(p.price, p.currency || s.original),
                        currency: p.currency || s.original,
                        cost:
                          p.cost != null
                            ? major(p.cost, p.currency || s.original)
                            : "",
                        threshold: p.threshold,
                        fractional: p.fractional,
                        alias: p.aliases?.join(", "),
                      }),
                    )}
                  </section>
                ),
            )}
          </>
        ) : ["Clients", "Customers"].includes(page) ? (
          <>
            {button("Add client", () => open("Client"))}
            {s.people.map(
              (n, i) =>
                find(n) && (
                  <section key={i}>
                    <h3>
                      {n} · #{i + 1}
                    </h3>
                    {cards(list.filter((o) => o.c === i))}
                    {button("Edit aliases", () =>
                      open("Client", {
                        customer: n,
                        c: i,
                        alias: s.aliases?.[i]?.join(", "),
                      }),
                    )}
                  </section>
                ),
            )}
          </>
        ) : page === "Records" || page === "Correction history" ? (
          records()
        ) : (
          <>
            {calendar && s.preset !== "Custom orders" ? (
              button("Book appointment", () => open("Booking"))
            ) : page === "Invoices" && list.length ? (
              <p>Open a record to preview its invoice.</p>
            ) : (
              button(cta, () => open(primaryKind))
            )}
            {matches.length ? cards(matches) : (
              <p>{query ? "No matching records." : calendar ? "No scheduled work or payment deadlines yet." : "No confirmed work yet."}</p>
            )}
          </>
        )}
      </div>
    );
  }
  function sheet() {
    let o = job,
      source = v.history.find((e) => e.id === d.target),
      cost = d.costs || [],
      entry = ["Order", "Booking", "Sale"].includes(k),
      base = d.text && (
        <blockquote>
          {d.text}
          {d.wording && <p>On-device suggestion: {d.wording}</p>}
        </blockquote>
      );
    const clarify=k==='Payment'&&d.text&&<div><label>Follow up<input value={d.replyText||''} maxLength={120} placeholder="Try: I meant Ada, or make it 150" onChange={e=>edit({replyText:e.target.value})}/></label>{button('Update draft',()=>{try{const next=correctPayment(d,v.jobs,name,s.aliases); if(next===null) close(); else edit(next)}catch(e){E(e.message)}})}</div>;
    const backupInput = (
      <label>
        Restore an exported backup into an empty business
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            try {
              let file = e.target.files[0];
              if (!file || file.size > 20000000)
                throw Error("Check backup size.");
              let copy = restore(await file.text(), key);
              edit({ copy });
            } catch (e) {
              E(e.message);
            }
          }}
        />
      </label>
    );
    if (k === "Migrate" || k === "Backups") {
      let raw = d.legacy || s;
      return (
        <>
          <p>
            A backup contains private records. Keep it safe. Clearing browser
            data or changing devices can remove access.
          </p>
          {button("Download backup", () => {
            download(backup(raw), "Kobira-backup");
            edit({ exported: true });
          })}
          {d.legacy ? (
            <>
              <p>Import a copy. The old business stays unchanged.</p>
              {!raw.currency &&
                select("Verified historical currency", "verified", [
                  "",
                  ...codes,
                ])}
              {check(
                "I saved the original and checked its currency",
                "verifiedBackup",
              )}
              <button
                className="primary wide"
                disabled={!d.exported || !d.verifiedBackup}
                onClick={() => {
                  try {
                    let b = migrate(
                      { ...raw, key: raw.key || "personal" },
                      d.verified,
                    );
                    b.key = key;
                    b.previousKey = raw.key || "personal";
                    save(b);
                  } catch (e) {
                    E(e.message);
                  }
                }}
              >
                Import copy
              </button>
            </>
          ) : (
            !cloud && !s.rev && personal && backupInput
          )}
          {d.copy && button("Restore " + d.copy.name, () => save(d.copy))}
        </>
      );
    }
    if (k === "Settings")
      return (
        <>
          <div className="settingsBody">
          <div className="businessBasics">
            {field("Business name", "name", "text", {placeholder: "Enter business name"})}
            {select("What do you do?", "preset", Object.keys(presets))}
            {select("Preferred currency", "currency", codes)}
            {d.preset === "Something else" && field("Your work", "custom")}
          </div>
          <details className="preference">
            <summary><Globe2 />Regional settings<ChevronRight /></summary>
            {field("Number and date locale", "locale")}
            {field("Business time zone", "zone")}
            {field("Speech locale (browser dependent)", "voice")}
          </details>
          <details className="preference">
            <summary><Wallet />Other currencies<ChevronRight /></summary>
            <div className="currencyGrid">
              {codes
                .filter((c) => c !== code)
                .map((c) => (
                  <label key={c} className="check">
                    <input
                      type="checkbox"
                      checked={d.accepted.includes(c)}
                      onChange={(e) =>
                        edit({
                          accepted: e.target.checked
                            ? [...d.accepted, c]
                            : d.accepted.filter((x) => x !== c),
                        })
                      }
                    />
                    {c}
                  </label>
                ))}
            </div>
          </details>
          <details className="preference">
            <summary><Settings />Workspace options<ChevronRight /></summary>
          <label className="check">
            <input
              type="checkbox"
              checked={
                d.tools?.includes("Stock") ||
                ["Retail", "Mixed"].includes(d.preset)
              }
              disabled={["Retail", "Mixed"].includes(d.preset)}
              onChange={(e) =>
                edit({ tools: e.target.checked ? ["Stock"] : [] })
              }
            />
            Stock and product sales
          </label>
          {check("Compact text mode", "compact")}
          </details>
          {d.initial && (
            <>
              <details className="preference">
                <summary><Files />Restore a backup<ChevronRight /></summary>
                {backupInput}
              </details>
              {d.copy && button("Restore " + d.copy.name, () => save(d.copy))}
            </>
          )}
          </div>
          <button
            className="primary wide saveBusiness"
            disabled={busy}
            onClick={() => saveSettings()}
          >
            Save settings
          </button>
        </>
      );
    if (k === "Listening")
      return (
        <>
          <h2>Listening…</h2>
          <p>Up to 20 seconds. Review the transcript before saving.</p>
          {button("Stop", () => speech.current?.stop())}
        </>
      );
    if (k === "Type")
      return (
        <>
          <label>
            <span className="sheetPrompt">What happened?</span>
            <textarea placeholder={`Try: Ada paid ${s.currency} 150`}
              maxLength={700}
              value={d.text || ""}
              onChange={(e) => edit({ text: e.target.value })}
            />
          </label>
          {button(
            "Check details",
            async () => {
              pending.current?.abort();
              let req = (pending.current = new AbortController());
              let timer = setTimeout(() => req.abort(), 12000);
              E("Checking…");
              try {
                let x = await understand(s, normal(d.text || ""), today, req.signal);
                if (req.signal.aborted || pending.current !== req) return;
                if (x.question && !["Sale", "Payment"].includes(x.kind))
                  throw Error(x.question);
                begin({ ...x, text: d.text });
              } catch (e) {
                if (pending.current === req) E(e.message);
              } finally {
                clearTimeout(timer);
                if (pending.current === req && req.signal.aborted)
                  E("Timed out. Edit or use Manual.");
              }
            },
            "primary wide",
          )}
          <div className="sheetPair">
            {button("Manual", () => open("Manual"))}
            {button("Retry voice", speak)}
          </div>
        </>
      );
    if (k === "Sale" && !s.products.length)
      return <><p>Add your first product and its opening stock, then record the sale.</p>{button("Add product", () => open("Product"))}</>;
    if (k === "Manual")
      return (
        <div className="menuGrid">
          {[
            "Order",
            "Booking",
            "Payment",
            "Expense",
            "Client",
            ...(stock ? ["Product", "Sale"] : []),
          ].map((a) => (
            <button key={a} onClick={() => open(a)}>
              {a}
            </button>
          ))}
        </div>
      );
    if (k === "Scan")
      return (
        <Receipt s={s} events={v.expenses} onDraft={begin} close={close} />
      );
    if (k === "Catch") return <CatchUp {...{ s, d, close, save, busy }} />;
    if (k === "Reminder")
      return <Reminder {...{ s, o, close }} load={async()=>{if(!cloud)return readBook(key);if((await cache(cloud.scope)).queue.length)throw Error('Sync pending. Check the balance online first.');return (await rpc('pull',{scope:cloud.scope})).book}} />;
    if (k === "Source" && source)
      return (
        <>
          {row(source.label, f(source.amount, source.currency))}
          <p>
            {source.sources?.map((t, i) => (
              <small key={i}>
                Reviewed source: {t.name} {t.ref} {t.note}
              </small>
            ))}
            {source.date} · {source.actor || "Legacy"} · {source.at}
          </p>
          <div>
            {source.reason && <p>Reason: {source.reason}</p>}
            {source.id && <details><summary>Record ID</summary>{source.id}</details>}
            {typeof source.doc === "string" && source.doc && <p>Document reference: {source.doc}</p>}
          </div>
          {source.rate && (
            <p>
              {source.rate} {source.direction} · {source.source} ·{" "}
              {source.rounding}
            </p>
          )}
          {(source.kind === "Reverse" || replacements.has(source.target)) &&
            button("View original", () => open("Source", {target: source.target}))}
          {reversals.has(source.id) && <p>Reversed: {reversals.get(source.id).reason}</p>}
          {replacements.has(source.kind === "Reverse" ? source.target : source.id) &&
            button("View replacement", () => open("Source", {target: replacements.get(source.kind === "Reverse" ? source.target : source.id).id}))}
          {source.order &&
            button("Open Replay", () =>
              replay(v.jobs.find((a) => a.id === source.order)),
            )}
          {v.active.includes(source) &&
            ["Payment", "Cost", "Expense", "Order", "Booking", "Sale"].includes(
              source.kind,
            ) &&
            button(source.rate ? "Reverse settlement" : "Correct entry", () =>
              open(source.rate ? "Undo" : "Correct", {
                target: source.id,
                order: source.order,
                currency: source.currency,
                customer: s.people[source.c],
                value: major(source.amount, source.currency),
                effective: source.date,
                quantity: source.quantity,
              }),
            )}
        </>
      );
    if (k === "Breakdown") {
      const a=d.from||data.from||today,b=d.to||data.to||today;
      const events=v.active.filter(e=>e.currency===code&&e.date>=a&&e.date<=b);
      const balances=v.jobs.filter(j=>j.currency===code&&j.due);
      return <><h3>{code} · {a}{a!==b&&' to '+b}</h3>
      {events.length?events.map(event):<p>No transactions in this period.</p>}
      <h3>Open balances · {code}</h3>{balances.length?cards(balances):<p>No outstanding balances.</p>}</>
    }
    if (k === "Estimate") {
      let result, msg;
      try {
        result = estimate({...v,groups:data.groups}, code, d.rates, d.rateDate);
      } catch (e) {
        msg = e.message;
      }
      return (
        <div className="shadow">
          <strong>Preview · No changes saved</strong>
          <p>
            Converted estimate. Enter your own rates. Each currency subtotal
            rounds half up. Open balances are current.
          </p>
          {moneyPanel(data.groups)}
          {select("Reporting currency", "currency", codes, (c) =>
            edit({ currency: c, rates: {} }),
          )}
          {field("Rate date", "rateDate", "date")}
          {Object.keys(data.groups)
            .filter((c) => c !== code)
            .map((c) => (
              <label key={c}>
                {code} per {c}
                <input
                  value={d.rates[c] || ""}
                  onChange={(e) =>
                    edit({ rates: { ...d.rates, [c]: e.target.value } })
                  }
                />
              </label>
            ))}
          {msg && <p>{msg}</p>}
          {result && (
            <>
              {result.excluded.length > 0 && (
                <p>Excluded without rates: {result.excluded.join(", ")}</p>
              )}
              {Object.entries(result.totals).map(([k, n]) => (
                <div key={k}>{row("Estimated " + k, f(n, code))}</div>
              ))}
            </>
          )}
        </div>
      );
    }
    if (k === "Everyone")
      return (
        <>
          <strong>Preview · No changes saved</strong>
          {Object.entries(v.groups).map(([c, g]) => (
            <section key={c}>
              {row("If everyone paid today", f(g.paid + g.due, c))}
              {row("Additional receipts", f(g.due, c))}
            </section>
          ))}
        </>
      );
    if (
      ["Query", "Replay", "Payment", "Preview", "Invoice", "Correct"].includes(
        k,
      ) &&
      !o &&
      !(k === "Correct" && source?.kind === "Expense")
    )
      return (
        <>
          {base}
          <h3>Choose a record</h3>
          {k==='Payment'&&<p>{d.question || 'Check the name and balance before applying the payment.'}</p>}
          {d.suggestion&&<p>Possible name match. Confirm the customer before applying a payment.</p>}{clarify}
          {(k==="Payment"?orderOptions(v.jobs,name,f,true):opts)
            .filter(([id]) => !d.choices?.length || d.choices.includes(id))
            .sort(([a],[b])=>Number(b===d.recentOrder)-Number(a===d.recentOrder))
            .map(([id, t]) => (
              <button
                className="outline wide"
                key={id}
                onClick={() => pick(id)}
              >
                {t}
              </button>
            ))}
          {(!opts.length || (k === "Payment" && !v.jobs.some(j => j.due > 0))) && <>
            <p>{opts.length ? "All balances are paid." : "Create a record before applying a payment. You can include a deposit."}</p>
            {button(cta, () => open(primaryKind))}
          </>}
        </>
      );
    if (k === "Invoice")
      return (
        <Invoice
          prepare={() => open("Reminder", choose(o))}
          s={s}
          o={o}
          close={close}
        />
      );
    function facts(a) {
      return (
        <div className="facts">
          {row(k === "Preview" ? "Value if discounted" : "Agreed value", f(a.amount, a.currency))}
          {row("Received / credited", f(a.paid, a.currency))}
          {k !== "Preview" && row("Still due", f(a.due, a.currency))}
          {Object.entries(a.costs).map(([c, n]) => (
            <div key={c}>{row("Recorded costs", f(n, c))}</div>
          ))}
          {row(
            "Contribution after recorded costs",
            a.contribution == null
              ? "Mixed currencies · not combined"
              : f(a.contribution, a.currency),
          )}
        </div>
      );
    }
    if (["Replay", "Query"].includes(k))
      return (
        <>
          {base}
          <h3>
            {name(o.c)} · {o.description}
          </h3>
          <p>
            {o.brief} {o.delivery} {o.time} {o.time && o.zone} {o.terms}
          </p>
          {facts(o)}
          <small>
            Costs reduce contribution, not the balance due. Recorded payments are not bank verification.
          </small>
          {k === "Replay" && (
            <div className="menuGrid">
              {o.due > 0 &&
                button("Record payment", () => open("Payment", choose(o)))}
              {o.due > 0 &&
                button("Settle in another currency", () =>
                  open("Settlement", {
                    ...choose(o),
                    currency:
                      s.accepted.find((c) => c !== o.currency) || o.currency,
                  }),
                )}
              {o.due > 0 &&
                button("Prepare reminder", () => open("Reminder", choose(o)))}
              {button("Invoice", () => open("Invoice", choose(o)))}
              {o.due > 0 &&
                button("Preview discount", () => open("Preview", choose(o)))}
              {button("Add cost", () => open("Expense", choose(o)))}
              {button("Add milestone", () => open("Milestone", choose(o)))}
              {o.time &&
                button("Reschedule", () =>
                  open("Schedule", {
                    ...choose(o),
                    delivery: o.delivery,
                    time: o.time,
                    zone: o.zone,
                  }),
                )}
              {!o.delivered &&
                button(o.kind === "Sale" ? "Hand over" : "Mark complete", () => open("Deliver", choose(o)))}
              {o.kind === "Sale" &&
                o.delivered &&
                !o.returned &&
                button("Return sale", () => open("Return", choose(o)))}
            </div>
          )}
          <h3>Replay</h3>
          {o.history.map(event)}
        </>
      );
    if (k === "Preview") {
      let p, msg;
      try {
        p = preview(o, d.value, d.percent);
      } catch (e) {
        msg = e.message;
      }
      return (
        <div className="shadow">
          <strong>Shadow Mode · Preview · No changes saved</strong>
          {base}
          {check("Percentage discount", "percent")}
          {field(
            d.percent ? "Discount %" : "Discount · " + o.currency,
            "value",
          )}
          <DiscountReview o={o} p={p} locale={s.locale} />
          {p ? facts(p) : <p>{msg}</p>}
          {button("Close preview", () => replay(o))}
        </div>
      );
    }
    if (k === "Correct" && !source)
      return (
        <>
          {base}
          <h3>Choose original cost</h3>
          {v.expenses
            .filter((e) => e.order === o.id)
            .map((a) => (
              <button
                key={a.id}
                onClick={() =>
                  edit({
                    target: a.id,
                    currency: a.currency,
                    effective: a.date,
                  })
                }
              >
                {a.label} · {a.date} · {f(a.amount, a.currency)}
              </button>
            ))}
        </>
      );
    let after, why;
    try {
      after = view(apply(s, { ...d, confirmed: true }), today);
    } catch (e) {
      why = e.message;
    }
    let next = after?.jobs.find((j) => j.id === (entry ? d.id + ":0" : o?.id)),
      matching = s.people.flatMap((n, i) =>
        n.toLowerCase() === d.customer?.trim().toLowerCase()
          ? [[i, n + " #" + (i + 1)]]
          : [],
      );
    return (
      <>
        {base}
        {k === "Correct" && o && (
          <>
            <h3>Before</h3>
            {facts(o)}
            <h3>After correction</h3>
          </>
        )}
        {next && facts(next)}
        {d.question && !(k === "Payment" && next && d.question === "How much did you receive?") && (
          <p role="alert">{d.question}</p>
        )}
        {d.text && button("Edit words", () => open("Type", { text: d.text }))}
        {d.ambiguous && check("I checked the currency and amount", "explicit")}
        {entry && (
          <>
            {k === "Sale" ? (
              <>
                {catalog()}
                {field("Quantity", "quantity")}
                {field("Units paid for", "paidUnits")}
              </>
            ) : (
              <>
                {field("Description", "description")}
                {field("Brief (optional)", "brief")}
                {field("Agreed total", "value")}
                {stock && (
                  <>
                    {catalog()}
                    {product && field("Parts quantity", "quantity")}
                    {check("Customer supplies the parts", "supplied")}
                  </>
                )}
              </>
            )}
            {field("Deposit", "deposit")}
            {currency()}
            {field("Delivery or booking date", "delivery", "date")}
            {k === "Booking" && (
              <>
                {field("Time", "time", "time")}
                {field("Booking time zone", "zone")}
                {check("Allow a conflicting booking", "conflict")}
              </>
            )}
            {field("Payment deadline", "deadline", "date")}
            {field("Payment terms", "terms")}
            {(product || k === "Sale") && check("Handed over now", "delivered")}
          </>
        )}
        {(entry ||
          k === "Client" ||
          (k === "Correct" &&
            ["Sale", "Order", "Booking"].includes(source.kind))) && (
          <>
            {field("Client name", "customer")}
            {matching.length > 1 &&
              select("Client ID", "c", [["", "Choose"], ...matching], (x) =>
                edit({ c: x === "" ? undefined : +x }),
              )}
            {matching.length > 0 &&
              check("Create a separate client with this name", "newClient")}
          </>
        )}
        {entry && (
          <>
            {cost.map((a, i) => {
              let set = (x) =>
                edit({
                  costs: cost.map((b, j) => (i === j ? { ...b, ...x } : b)),
                });
              return (
                <section key={i}>
                  <label>
                    Direct cost
                    <input
                      value={a.label}
                      onChange={(e) => set({ label: e.target.value })}
                    />
                  </label>
                  <label>
                    Cost amount
                    <input
                      value={a.value ?? a.amount}
                      onChange={(e) => set({ value: e.target.value })}
                    />
                  </label>
                  <label>
                    Cost currency
                    <select
                      value={a.currency || code}
                      onChange={(e) => set({ currency: e.target.value })}
                    >
                      {s.accepted.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  {button("Remove cost", () =>
                    edit({ costs: cost.filter((_, j) => i !== j) }),
                  )}
                </section>
              );
            })}
            {button("Add cost", () =>
              edit({
                costs: [...cost, { label: "", value: "", currency: code }],
              }),
            )}
          </>
        )}
        {["Product", "Client"].includes(k) && (
          <label>
            Aliases, comma separated
            <input
              value={d.alias || ""}
              onChange={(e) =>
                edit({
                  alias: e.target.value,
                  aliases: e.target.value
                    .split(",")
                    .map((x) => x.trim())
                    .filter(Boolean),
                })
              }
            />
          </label>
        )}
        {k === "Product" && (
          <>
            {field("Product name", "description")}
            {field("Variant", "variant")}
            {field("Unit", "unit")}
            {currency()}
            {field("Price", "value")}
            {field("Purchase cost per unit", "cost")}
            {!product && field("Opening units", "stock")}
            {field("Low stock threshold", "threshold")}
            {check("Allow fractional quantities", "fractional")}
          </>
        )}
        {k === "Restock" && (
          <>
            {field("Units received", "quantity")}
            {after &&
              product.cost != null &&
              row(
                "Preview at recorded cost",
                f(product.cost * Number(d.quantity), code),
              )}
          </>
        )}
        {k === "Expense" && (
          <>
            {field("Merchant or expense", "description")}
            {select("Assign expense", "order", [
              ["", "General overhead"],
              ...opts,
            ])}
            {field("Expense date", "date", "date")}
          </>
        )}
        {k === "Payment" && (
          <>
            <b>{name(o.c)} · {o.description}</b>
            <details className="matchInfo"><summary>Why this match?</summary>
            <p>{d.text && (' '+normal(d.text)+' ').includes(' '+normal(name(o.c))+' ')?'Your message names '+name(o.c)+'. ':'Check the selected customer, '+name(o.c)+'. '}
            {v.jobs.filter(j=>j.c===o.c&&j.due).length===1&&o.due?'This is their only outstanding balance. ':'Check the description and date. '}
            {o.description} · {o.date} · {f(o.due,o.currency)} outstanding. Confirm receipt separately.</p></details>
            {field("Payment date", "date", "date")}
            {clarify}
            {select("Apply to", "order", opts, pick)}
            {v.jobs
              .filter(
                (j) =>
                  j !== o && j.c === o.c && j.due && j.currency === o.currency,
              )
              .map((j) => (
                <label key={j.id}>
                  Optional split to {j.description} · {j.date} ·{" "}
                  {f(j.due, j.currency)} due
                  <input
                    value={d.allocations?.[j.id] || ""}
                    onChange={(e) =>
                      edit({
                        allocations: {
                          ...d.allocations,
                          [j.id]: e.target.value,
                        },
                      })
                    }
                  />
                  {after && (
                    <small>
                      New balance:{" "}
                      {f(after.jobs.find((a) => a.id === j.id).due, j.currency)}
                    </small>
                  )}
                </label>
              ))}
            {next &&
              row(
                "Applied to " + o.description,
                f(o.due - next.due, o.currency),
              )}
          </>
        )}
        {["Expense", "Payment", "Settlement", "Correct"].includes(k) && (
          <>
            {field("Amount", "value")}
            {currency()}
          </>
        )}
        {k === "Settlement" && (
          <>
            {field("Agreed credit · " + o.currency, "applied")}
            {field(code + " per " + o.currency, "rate")}
            {field("Rate source", "source")}
            {field("Fee · " + code, "fee")}
            <small>Round half up. No automatic exchange quote.</small>
          </>
        )}
        {k === "Schedule" && (
          <>
            {field("Booking date", "delivery", "date")}
            {field("Time", "time", "time")}
            {field("Time zone", "zone")}
            {check("Allow conflict", "conflict")}
          </>
        )}
        {k === "Milestone" && field("Milestone", "description")}
        {k === "Return" && check("I refunded the recorded payments", "refund")}
        {k === "Correct" && (
          <>
            {row(
              "Original · " + source.label,
              f(source.amount, source.currency),
            )}
            {field("Effective date", "effective", "date")}
            {source.kind === "Sale" && field("Quantity", "quantity")}
            {source.kind === "Payment" &&
              select("Allocation", "order", opts, pick)}
          </>
        )}
        {["Undo", "Correct"].includes(k) && field("Reason", "reason")}
        {["Attach", "Dismiss"].includes(k) && <p>{d.description}</p>}
        {o && (k==='Payment'||k==='Settlement')&&<div className="matchInfo" aria-live="polite">{row('Previous balance',f(o.due,o.currency))}{row('Proposed balance',next?f(next.due,o.currency):'Check amount')}</div>}
        {o && k!=='Payment'&&k!=='Settlement'&& (
          <>{row("Current due · " + o.description, f(o.due, o.currency))}</>
        )}
        {after &&
          after.stock.map(
            (n, i) =>
              n !== v.stock[i] && (
                <p key={i}>
                  {s.products[i]?.name}: {v.stock[i]} → {n}
                </p>
              ),
          )}
        {why && <p className="warn">{why}</p>}
        {check("Confirm details", "confirmed")}
        <button
          className="primary wide"
          disabled={
            busy || !after || !d.confirmed || (d.ambiguous && !d.explicit)
          }
          onClick={() => save()}
        >
          {busy ? "Saving records…" : "Save all"}
        </button>
      </>
    );
  }
  function saveSettings() {
    save(null, { ...d, confirmed: true });
  }
  return (
    <div className={"global " + (s.compact ? "compact" : "")}>
      <header>
        <a href="#">
          <Brand />
        </a>
        <button onClick={() => open("Settings", settings(s))}>
          <span>{s.name}</span>
          <Settings />
        </button>
      </header>
      <nav>
        {nav.map((p, i) => {
          let Icon = [
            House,
            work === "Calendar" ? CalendarDays : BriefcaseBusiness,
            retail ? Boxes : Users,
            Menu,
          ][i];
          return (
            <button
              key={p}
              aria-current={page === p ? "page" : undefined}
              onClick={() => go(p)}
            >
              <Icon />
              {p}
            </button>
          );
        })}
        <div className="toolsNav">
          {[
            ["Records", Files],
            ["Invoices", ReceiptText],
            ["Reports", ChartNoAxesColumn],
          ].map(([p, Icon]) => (
            <button
              key={p}
              aria-current={page === p ? "page" : undefined}
              onClick={() => go(p)}
            >
              <Icon />
              {p}
            </button>
          ))}
        </div>
      </nav>
      <main key={page}>
        <div className="gline">
          <h1>{page}</h1>
          <small>
            <CalendarDays />{" "}
            {new Intl.DateTimeFormat(s.locale, {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            }).format(new Date(today + "T12:00:00Z"))}
          </small>
        </div>
        {cloud?<button className="device" onClick={cloud.open}>Account · {cloud.status}</button>:personal && (
          <small className="device">
            On this device only · Clearing browser data removes records. Export
            a backup.
          </small>
        )}
        {key===demoKey&&!cloud&&<aside className="demoNotice">
          <span><strong>Fictional demo</strong> · Saved in this browser only
          {page==='Today'&&<small>Try Type → “How much does Sarah owe?”</small>}</span>
          <button type="button" onClick={async()=>{
            if(!window.confirm('Reset this demo? Your demo edits will be replaced with fresh sample records. Guest and account records will not change.'))return;
            try {
              await readBook(demoKey,cur=>{
                if(cur?.rev!==s.rev)throw Error('Demo changed in another tab. Reload before resetting.');
                const fresh=seedDemo();fresh.rev=Math.max(fresh.rev,cur.rev+1);return fresh;
              });
              if(location.hash==='#demo')location.reload();
            }catch(e){N(e.message)}
          }}>Reset demo</button>
        </aside>}
        {offer&&personal&&!cloud&&<Login prompt/>}
        <div className={page === "Today" ? "gcols" : ""}>{content()}</div>
      </main>
      {note && <div role="status">{note}</div>}
      <dialog
        ref={dialog}
        className="sheet"
        data-sheet={k}
        aria-labelledby="sheet-title"
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) {
            if (d?.initial || d?.legacy) location.hash = "";
            close();
          }
        }}
      >
        {d && (
          <>
            <div className="gline sheetHead">
              <h2 id="sheet-title" tabIndex={-1}>
                {{
                  Catch: "Catch up",
                  Reminder: "Prepare reminder",
                  Type: "What happened?",
                  Order: s.preset === "Client work" ? "Review project" : s.preset === "Custom orders" ? "Review order" : "Review work",
                  Source: "Record details",
                  Correct: "Correct entry",
                  Booking: "Appointment",
                  Sale: "Review sale",
                  Everyone: "Preview",
                  Settings: "Your business",
                  Migrate: "Protect your records",
                }[k] || k}
              </h2>
              <button
                aria-label="Close"
                disabled={busy}
                onClick={() => {
                  if (d.initial || d.legacy) location.hash = "";
                  close();
                }}
              >
                <X />
              </button>
            </div>
            {sheet()}
            {busy && <progress aria-label="Saving records"/>}{err && <p role="alert">{err}</p>}
          </>
        )}
      </dialog>
    </div>
  );
}
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('/sw.js').catch(()=>{});
import {finishLogin} from './cloud/browser';
collect().then(()=>finishLogin()).finally(()=>createRoot(document.getElementById('root')).render(<App />));