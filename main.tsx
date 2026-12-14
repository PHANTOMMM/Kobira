import {Scan} from "./scan";import {Jobs,OrderUI,Setup} from './order-ui';import {pulse,scope,empty,intent,business,orders,moneyFor,daily,approve,currencyCheck} from './orders.mjs';import fixture from './fixture.json';const examples={steps:fixture.steps.map(({say})=>({say}))};
import { useState as state, useEffect as effect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Users,
  Boxes,
  History,
  NotebookText,
  Settings,
  ExternalLink,
  Mic,
  Keyboard,
  SquarePlus,
  ShieldCheck,
  ArrowRight,
  Plus,
  Pencil,
  Box,
  CreditCard,
  ChevronRight,
  Store,
  Coins,
  Wallet,
  CalendarDays,
  Search,
  X,
  Square,
  Eye,
} from "lucide-react";
import { Landing, Brand } from "./landing";
import eggs from "./eggs.webp";
import {
  report,
  store,
  demo,
  post,
  day,
  valid,
  requireThat,
} from "./ledger.mjs";
import { parse } from "./parse.mjs";
const pages = [
    "Today",
    "Customers",
    "Stock",
    "History",
    "Daily summary",
    "Settings",
  ],
  icons = [House, Users, Boxes, History, NotebookText, Settings],
  money = (n) =>
    "₦" + (n / 100).toLocaleString("en-NG", { maximumFractionDigits: 2 }),
  dateLabel = (d) =>
    new Date(d + "T12:00Z").toLocaleDateString("en-GB", { dateStyle: "long" }),
  unit = (p, n) => n + " " + p.unit + (n === 1 ? "" : "s"),
  price = (v) =>
    /^\d+(\.\d{1,2})?$/.test(String(v)) ? Math.round(v * 100) : NaN;
function Wave() {
  return (
    <div className="wave" aria-hidden>
      {[
        8, 14, 24, 16, 36, 49, 32, 19, 45, 65, 84, 100, 69, 46, 26, 38, 25, 15,
        24, 12, 8,
      ].map((h, i) => (
        <i key={i} style={{ height: h + "%" }} />
      ))}
    </div>
  );
}
function Row({ a, b, cls = "" }) {
  return (
    <div className="row">
      <span>{a}</span>
      <strong className={cls}>{b}</strong>
    </div>
  );
}
const route = () => location.hash==="#Service"?0:
  pages.findIndex((p) => encodeURIComponent(p) === location.hash.slice(1));
function App() {
  let [page, setPage] = state(route),
[s,set]=state(()=>scope(demo(),"example")),
    [ready, readySet] = state(false),
[mode,modeSet]=state(()=>location.hash==="#Service"?"service":sessionStorage.getItem("kobira-mode")||"example"),
    [err, error] = state(""),
    [d, D] = state(null),
    [c, C] = state(0),
    [p, P] = state(0),
    [query, Q] = state(""),
    [filter, F] = state(0),
    [when, W] = state(day()),
    [note, N] = state(""),
    [busy, B] = state(false),
    [seconds, T] = state(0);
  let dialog = useRef(null),
    voice = useRef(null);
const [,refresh]=state(0);effect(()=>{let timer=setInterval(()=>refresh(v=>v+1),30000);return()=>clearInterval(timer)},[]);const money=moneyFor(s),today=day(new Date(),s.zone),x=report(s,today),jobs=orders(s),stats=daily(s,today),ys=daily(s,when),debt=x.debt.map((v,i)=>v+jobs.filter(o=>o.c===i).reduce((a,b)=>a+b.due,0)),
    product = s.products[p],
    name = (i) => s.people[i] || "Walk-in",
    other = mode === "example" ? "personal" : "example",
    due = x.debt.findIndex((v) => v > 0),
    rows = x.active.slice().reverse(),
    person = page === 1,
    lookup = person ? s.people : s.products.map((z) => z.name);
  function stop() {
    if (voice.current) {
      let v = voice.current;
      voice.current = null;
      v.abort();
    }
  }
  function open(next = null) {
    stop();
    error("");
    D(next ? { id: crypto.randomUUID(), ...next } : null);
  }
  function clean() {
    Q("");
    F(0);
    P(0);
    C(0);
    open();
    window.scrollTo(0, 0);
  }
  async function load(m) {
    try {
let raw=await store(m);let fresh=m==='service'&&!raw.key?business('service','Studio demo','Services','NGN','Africa/Lagos','en-NG'):scope(raw,m);
      if (m === "personal" && fresh.name === "Example shop") {
        open({kind:"Business"});
        return;
      }
set(fresh);W(day(new Date(),fresh.zone));sessionStorage.setItem('kobira-mode',m);
      modeSet(m);
      readySet(true);
      clean();
    } catch {
      error(
        "This browser blocked storage. Open the file directly in a browser to save.",
      );
    }
  }
  effect(() => {
    load(mode);
    const change = (event) => {
if(location.hash==='#Service'||(location.hash==='#Today'&&!pages.some(p=>event.oldURL.endsWith('#'+encodeURIComponent(p))))){let key=location.hash==='#Service'?'service':'example';readySet(false);load(key);history.replaceState(null,'','#Today');setPage(0)}else setPage(route());
      clean();
      if (route() < 0)
        requestAnimationFrame(() =>
          document.getElementById(location.hash.slice(1))?.scrollIntoView(),
        );
    };
    window.addEventListener("hashchange", change);
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("hashchange", change);
      stop();
    };
  }, []);
  effect(() => {
    if (d && !dialog.current?.open) dialog.current?.showModal();
    if (!d) dialog.current?.close();
  }, [d]);
  effect(() => {
    if (!note) return;
    let t = setTimeout(() => N(""), 2500);
    return () => clearTimeout(t);
  }, [note]);
  effect(() => {
    if (d?.kind !== "Listening") return;
    let n = 0,
      id = setInterval(() => {
        T(++n);
        if (n >= 20) {
          clearInterval(id);
          voice.current?.stop();
        }
      }, 1000);
    return () => clearInterval(id);
  }, [d?.kind]);
  async function commit(change, msg = "Saved", m = mode) {
    B(true);
    try {
      let fresh = await store(m, (cur) => {
        requireThat(
          m !== mode ? cur.name === "Example shop" : cur.rev === s.rev,
          "Shop changed. Reopen the shop before saving.",
        );
let active=mode==='service'&&!cur.key?s:scope(cur,mode);return change(active);
 });
set(scope(fresh,m));sessionStorage.setItem('kobira-mode',m);
      if (m !== mode) {
        modeSet(m);
        clean();
      }
      open();
      N(msg);
    } catch (e) {
      error("Not saved. " + e.message);
    } finally {
      B(false);
    }
  }
  function interpret(text){let ambiguous=currencyCheck(s,text);let client=jobs.some(o=>text.toLowerCase().includes(name(o.c).toLowerCase()));if(!client&&s.products.length&&!ambiguous){try{let retail=parse(s,text);draft({...retail,text});return}catch{}}let job=intent(s,text);open(job)}
function listen() {
    let R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) {
      open({ kind: "Type", text: "" });
      error("Voice unavailable in this browser. Type or add manually.");
      return;
    }
    open({ kind: "Listening" });
    T(0);
    let r = new R();
    voice.current = r;
    r.lang = "en-NG";
    r.onresult = (e) => {
      if (voice.current === r)
        open({ kind: "Type", text: e.results[0][0].transcript });
    };
    r.onend = r.onerror = () => {
      if (voice.current === r) {
        open({ kind: "Type", text: "" });
        error(
          "Couldn’t hear you. Check microphone permission or type instead.",
        );
      }
    };
    try {
      r.start();
    } catch {
      r.onerror();
    }
  }
  const draft = (e = {}) =>
      open({
        kind: "Sale",
        p: 0,
        c: -1,
        q: "",
rate:(s.products[0]?.price||0)/100,
        amount: "",
        ...e,
        ...(e.price != null ? { rate: e.price / 100 } : {}),
        ...(e.paid != null ? { amount: e.paid / 100 } : {}),
      }),
    payment = (i) => draft({ kind: "Repayment", c: i }),
    show = (e) => open({ kind: "Receipt", e }),
    badge = (i) => (
      <b className="avatar">
        {name(i)
          .split(" ")
          .map((w) => w[0])
          .join("")
          .slice(0, 2)
          .toUpperCase()}
      </b>
    ),
    match = (t) => t.toLowerCase().includes(query.toLowerCase()),
    search = (
      <label className="search">
        <Search />
        <input
          placeholder={"Search " + pages[page]?.toLowerCase()}
          value={query}
          onChange={(e) => Q(e.target.value)}
        />
      </label>
    ),
    art = (i) =>
      s.products[i].name === "Eggs" ? (
        <img className="egg" src={eggs} alt="" />
      ) : (
        <Box size={35} />
      ),
    summary = (i) => (
      <div className="stats">
        {["Collected today", "Spent today", "Customers owe"].map((a, j) => {
          let Icon = [Store, Coins, Wallet][j];
          return (
            <div key={a}>
              <Icon />
              <span>
                {a}
                <strong className={j === 2 ? "debt" : ""}>
                  {money([x.paid+stats.paid,x.expense+stats.spent,x.total+stats.due][j])}
                </strong>
              </span>
            </div>
          );
        })}
      </div>
    );
  function entries(list) {
    return list.length ? (
      list.map((e) => (
        <button className="entry" key={e.id} onClick={() => show(e)}>
          {["Sale", "Repayment"].includes(e.kind) ? badge(e.c) : <Box />}
          <span>
            <b>
              {e.kind === "Expense"
                ? e.memo
                : e.kind === "Restock"
                  ? s.products[e.p].name
                  : name(e.c)}
            </b>
            <small>
              {e.kind === "Sale"
                ? s.products[e.p].name + " · " + unit(s.products[e.p], e.q)
                : e.kind}{" "}
              · {dateLabel(e.date)}
            </small>
          </span>
          <span>
            <b>
              {e.kind === "Restock"
                ? "+" + e.q
                : money(e.kind === "Sale" ? e.price * e.q : e.paid)}
            </b>
            <small
              className={
                e.kind === "Sale" && e.paid < e.price * e.q ? "debt" : "green"
              }
            >
              {e.kind === "Sale"
                ? e.paid === e.price * e.q
                  ? "Paid"
                  : e.paid
                    ? "Partly paid"
                    : "Unpaid"
                : e.kind === "Expense"
                  ? "Spent"
                  : "Received"}
            </small>
          </span>
          <ChevronRight />
        </button>
      ))
    ) : (
      <p>No entries yet.</p>
    );
  }
  const voiceBox = (
    <>
      <div className="voice">
        <h2>What’s happening in your shop?</h2>
        <p>Describe a sale, an order or a payment.</p>
        <Wave />
        <button className="speak" onClick={listen}>
          <Mic />
          Tap to speak
        </button>
        <small>
          <ShieldCheck /> Your browser may send audio to its speech service. Use
          fictional names.
        </small>
      </div>
      <div className="line twin">
        <button
          className="outline"
          onClick={() => open({ kind: "Type", text: "" })}
        >
          <Keyboard />
          Type instead
        </button>
<button className="outline" onClick={()=>open({kind:'Manual'})}>
          <SquarePlus />
          Add manually
        </button>
      </div>
    </>
  );
  let selected = person ? c : p,
    filtered = lookup
      .map((a, i) => i)
      .filter(
        (i) =>
          match(lookup[i]) &&
          (!filter ||
            (person
              ? filter === 1
? debt[i]>0
: !debt[i]
              : filter === 1
                ? x.stock[i] > 0 && x.stock[i] <= s.products[i].threshold
                : !x.stock[i])),
      ),
    i = filtered.includes(selected) ? selected : filtered[0],
    item = s.products[i];
  let y = report(s, when);
  if (page < 0) return <Landing />;
  return (
    <div className="workspace">
      <aside>
        <a href="#">
          <Brand />
        </a>
        <button className="outline" onClick={() => open({ kind: "Switch" })}>
          {s.name}
          <ChevronRight />
        </button>
        <nav>
          {pages.map((t, j) => {
            let Icon = icons[j];
            return (
              <a
                key={t}
                href={"#" + encodeURIComponent(t)}
                aria-current={page === j ? "page" : undefined}
              >
                <Icon />
                {t}
              </a>
            );
          })}
          <a href="#">
            <ExternalLink />
            Back to website
          </a>
        </nav>
      </aside>
      <main key={page}><nav className="dock">{[0,3,1,5].map((j,i)=>{let Icon=icons[j],content=<><Icon/>{['Home','Records','Customers','More'][i]}</>;return i===3?<button key={i} aria-expanded={d?.kind==='More'} onClick={()=>open({kind:'More'})}>{content}</button>:<a key={i} href={'#'+pages[j]} aria-current={page===j?'page':undefined}>{content}</a>})}</nav>
        <div className="mobile">
          <a href="#">
            <Brand />
          </a>
          <a href="#Settings" aria-label="Shop settings">
            <Settings />
          </a>
        </div>
        <button className="mobile context" onClick={()=>open({kind:'Switch'})}>{s.name} <ChevronRight/></button>
        {!ready ? (
          <p>{err || "Opening your shop…"}</p>
        ) : (
          <>
            <div className={"layout " + (page === 0 ? "home" : "")}>
              <div>
                <header>
                  <div>
                    <h1>{pages[page]}</h1>
                    <p>
                      {
                        [
                          "Your business at a glance.",
                          "Keep track of your customers and what they owe.",
                          "Know what’s left on your shelves.",
                          "Open an entry to view or correct it.",
                          "Activity by day in "+s.zone,
                          "Manage this browser’s shop.",
                        ][page]
                      }
                    </p>
                  </div>
                  {page === 0 ? (
                    <span className="calendar">
                      <CalendarDays />
                      {dateLabel(today)}
                    </span>
                  ) : page === 1 || page === 2 ? (
                    <button
                      className="primary"
                      onClick={() =>
                        open({ kind: person ? "Customer" : "Product" })
                      }
                    >
                      <Plus />
                      Add {person ? "customer" : "product"}
                    </button>
                  ) : page === 4 ? (
                    <input
                      aria-label="Summary date"
                      type="date"
                      value={when}
                      onChange={(e) => W(e.target.value)}
                    />
                  ) : null}
                </header>
                {page === 0 && (
                  <>
                    {summary(0)}{pulse(s,today).map(v=><div className="line mint" key={v.id}><button onClick={()=>{if(v.order)open({...empty(s,'View'),order:v.order});else{location.hash='Stock';setTimeout(()=>P(v.p),150)}}}>Pulse · {v.title}</button><button aria-label="Dismiss alert" onClick={()=>commit(cur=>({...cur,dismissed:[...(cur.dismissed||[]),v.id]}),'Dismissed')}><X/></button></div>)}
<div className="orderShelf"><div className="line"><h2>Orders</h2><button className="outline" onClick={()=>open(empty(s,'Order'))}><Plus/>New order</button></div>{jobs.length?<Jobs s={s} open={open}/>:<p>Track a job, its payments and costs together.</p>}</div><h2>Retail & expenses</h2>
                    <section>
                      {entries(rows.slice(0, 3))}
                      <a className="link" href="#History">
                        View all transactions <ArrowRight />
                      </a>
                    </section>
{s.products.length>0&&<div className="desktop">
                      <h2>Stock overview</h2>
<section className="line">
                        {art(0)}
                        <div>
                          <b>{s.products[0].name}</b>
                          <small>{unit(s.products[0], x.stock[0])} left</small>
                        </div>
                        <a className="outline" href="#Stock">
                          View stock
                        </a>
                      </section>
</div>}
                  </>
                )}
                {(person || page === 2) && (
                  <div className="split">
                    <section>
                      {search}
                      <div className="filters">
                        {(person
                          ? ["All customers", "Outstanding", "Settled"]
                          : ["All stock", "Low stock", "Out of stock"]
                        ).map((a, j) => (
                          <button
                            key={a}
                            className={j === filter ? "primary" : "outline"}
                            onClick={() => F(j)}
                          >
                            {a}
                          </button>
                        ))}
                      </div>
                      {filtered.map((j) => (
                        <button
                          key={j}
                          className={"entry " + (j === i ? "current" : "")}
                          onClick={() => {
                            person ? C(j) : P(j);
                            if (innerWidth < 800)
                              document
                                .querySelector(".detail")
                                ?.scrollIntoView();
                          }}
                        >
                          {person ? badge(j) : art(j)}
                          <b>{lookup[j]}</b>
                          <strong
                            className={
                              (person ? debt[j] : x.stock[j] <= s.products[j].threshold)
                                ? "debt"
                                : "green"
                            }
                          >
                            {person
                              ? debt[j]
                                ? money(debt[j]) + " owed"
                                : "Settled"
                              : unit(s.products[j], x.stock[j])}
                          </strong>
                          <ChevronRight />
                        </button>
                      ))}
                      {!filtered.length && <p>No matches.</p>}
                    </section>
                    {i != null && (
                      <section className="ticket detail">
                        <div className="line">
                          {person ? badge(i) : art(i)}
                          <h2>{lookup[i]}</h2>
                          <button
                            aria-label="Edit"
                            onClick={() =>
                              open({
                                kind: person ? "Customer" : "Product",
                                edit: i,
                              })
                            }
                          >
                            <Pencil />
                          </button>
                        </div>
                        <hr />
                        {person ? (
                          <>
                            <span>Still owed</span>
<h1 className="debt">{money(debt[i])}</h1><Jobs s={s} open={open} filter={o=>o.c===i}/>
                            <button
                              className="primary wide"
                              disabled={!x.debt[i]}
                              onClick={() => payment(i)}
                            >
                              <CreditCard />
                              Record payment
                            </button>
                          </>
                        ) : (
                          <>
                            <span>Available stock</span>
                            <h2>{unit(item, x.stock[i])}</h2>
                            <Row
                              a={"Price per " + item.unit}
                              b={money(item.price)}
                            />
                            <Row
                              a="Cost per unit"
                              b={
                                item.cost == null ? "Unknown" : money(item.cost)
                              }
                            />
                            <button
                              className="primary wide"
                              onClick={() => draft({ kind: "Restock", p: i })}
                            >
                              <Box />
                              Restock product
                            </button>
                          </>
                        )}
<h3>{person ? "Transaction" : "Stock"} history</h3>
                        {entries(
                          rows.filter((e) =>
                            person
                              ? e.c === i &&
                                ["Sale", "Repayment"].includes(e.kind)
                              : e.p === i &&
                                ["Sale", "Restock"].includes(e.kind),
                          ),
                        )}
                        {!person && (
                          <Row a="Opening stock" b={unit(item, item.qty)} />
                        )}
                      </section>
                    )}
                  </div>
                )}
                {page === 3 && (
                  <section>
{search}<Jobs s={s} open={open} filter={o=>match(o.label+" "+name(o.c))}/>
                    {entries(
                      rows.filter((e) =>
                        match(
                          [
                            e.date,
                            e.kind,
                            name(e.c),
                            s.products[e.p]?.name,
                            e.memo,
                          ].join(" "),
                        ),
                      ),
                    )}
                    {s.events.length > rows.length && (
                      <details>
                        <summary>Correction log</summary>
                        {s.events
                          .filter((e) => !rows.includes(e))
                          .map((e) => (
                            <button key={e.id} onClick={() => show(e)}>
                              Replaced {e.kind} · {e.date} ·{" "}
                              {money(e.paid || 0)}
                            </button>
                          ))}
                      </details>
                    )}
                  </section>
                )}
                {page === 4 && (
                  <section className="ticket narrow"><h3>Due on this date</h3>{jobs.some(o=>o.deadline===when&&o.due)?<Jobs s={s} open={open} filter={o=>o.deadline===when&&o.due}/>:<p>No open payments due on this date.</p>}
                    {[
                      ["Sales", y.sales],
                      ["Paid at sale", y.initial],
                      ["Repayments", y.repay],
                      ["Total collected", y.paid+ys.paid],
                      ["Expenses", y.expense+ys.spent],
                      ["Still owed across all dates", x.total+ys.due],
                      ["Estimated gross profit", y.margin],
                    ].map(
                      ([k, v]) =>
                        v != null && <button className="wide breakdown" key={k} onClick={()=>open({kind:'Sources',label:k})}><Row a={k} b={money(v)}/><ChevronRight/></button>,
                    )}
                    <hr />
                    <button
                      className="outline"
                      onClick={() => draft({ kind: "Expense" })}
                    >
                      <Plus />
                      Record expense today
                    </button>
                  </section>
                )}
                {page === 5 && (
                  <section className="narrow">
                    <h2>{s.name}</h2>
<p>{s.type} · {s.currency} · {s.zone}</p>
                    <p>
                      Records stay on this device. Clearing browser data can
                      erase them. No cloud backup.
                    </p>
                    <p>
process audio remotely. Local intent classification and field rules support limited English.


                    </p>
                    <button
                      className="outline"
                      onClick={() => open({ kind: "Switch" })}
                    >
                      Switch shop
                    </button>
                    {mode === "example" && (
                      <button
                        className="debt"
                        onClick={() => open({ kind: "Reset" })}
                      >
                        Reset example shop
                      </button>
                    )}
                    <a className="link" href="#">
                      Back to website
                    </a>
                  </section>
                )}
              </div>
              {page === 0 && (
                <div>
                  {voiceBox}<button className="wide scan" onClick={()=>open({kind:"Scan"})}><NotebookText/>Scan receipt</button>
                  {due >= 0 && (
                    <section className="ticket">
                      <h3>Outstanding balance</h3>
                      <Row
                        a={name(due)}
                        b={money(x.debt[due]) + " owed"}
                        cls="debt"
                      />
                      <button
                        className="primary wide"
                        onClick={() => payment(due)}
                      >
                        <CreditCard />
                        Record payment
                      </button>
                    </section>
                  )}
                </div>
              )}
            </div>
            <a href="#Daily%20summary" className="mobile link">
              Daily summary
            </a>
          </>
        )}
      </main>
      <dialog
        ref={dialog}
        onCancel={() => open()}
        aria-label={d?.kind || "Entry"}
      >
        {d && popup()}
      </dialog>
      {note && <div role="status">{note}</div>}
    </div>
  );
  function popup() {
if(d.kind==="Scan")return <Scan {...{s,commit,d,open,err,busy}}/>;if(d.key)return <OrderUI {...{s,d,open,commit,error,err,busy,D}}/>;if(d.kind==='Business')return <><Setup {...{commit,open}}/>{err}</>;let { kind:k,edit:j,e}=d,
      prod = s.products[d.p],
      original = s.products[j],
      sale = k === "Sale",
      pay = k === "Repayment",
      r = k === "Restock",
      q = Number(d.q),
      amount = price(d.amount),
      rate = price(d.rate),
      total = rate * q,
      old = s.events.find((a) => a.id === d.fix),
      before = (x.debt[d.c] || 0) + (pay && old?.c === d.c ? old.paid : 0),
      available = x.stock[d.p] + (sale && old?.p === d.p ? old.q : 0),
      labels = {
        Setup: "Set up my shop",
        Customer: j == null ? "Add customer" : "Edit customer",
        Product: j == null ? "Add product" : "Edit product",
        Switch: "Switch shop",
        Reset: "Reset example shop?",
        Listening: "Listening…",
        Type: "Type or edit an entry",
        Sale: "Check sale",
        Answer: "Customer balance",
        Clarify: "How much did " + name(d.c) + " pay?",
        Repayment: "Record payment",
        Restock: "Restock product",
        Receipt: e?.kind + " details",
      };
    function update(obj) {
      error("");
      D({ ...d, ...obj });
    }
    function field(label, key, v = "", numeric = false) {
      return (
        <label>
          {label}
          <input
            maxLength={70}
            inputMode={numeric ? "decimal" : "text"}
            value={d[key] ?? v}
            onChange={(ev) => {
              let value = ev.target.value;
              update({
                [key]: value,
                ...(key === "amount"
                  ? { paidUnits: null }
                  : key === "rate" && d.paidUnits
                    ? { amount: String((price(value) * d.paidUnits) / 100) }
                    : {}),
              });
            }}
          />
        </label>
      );
    }
    let save = (label, action) => (
        <button
          disabled={busy}
          className="primary wide"
          onClick={() => {
            try {
              action();
            } catch (e) {
              error(e.message);
            }
          }}
        >
          {label}
        </button>
      ),
      select = (label, key, opts, walk = false) => (
        <label>
          {label}
          <select
            value={d[key]}
            onChange={(e) => {
              let id = +e.target.value;
              update({
                [key]: id,
                ...(key === "p"
                  ? {
                      rate: s.products[id].price / 100,
                      amount: "",
                      paidUnits: null,
                    }
                  : {}),
              });
            }}
          >
            {walk && <option value={-1}>Walk-in</option>}
            {opts.map((a, i) => (
              <option key={i} value={i}>
                {a}
              </option>
            ))}
          </select>
        </label>
      );
    return (
      <>
        <div className="line">
          <h2>{d.fix ? "Correct entry" : labels[k] || k}</h2>
          <button aria-label="Close" onClick={() => open()}>
            <X />
          </button>
        </div>
        {k==='Sources'&&<><h3>{d.label}</h3><Jobs s={s} open={open} filter={o=>d.label.startsWith('Still')?o.due>0:o.active.some(e=>e.date===when&&e.kind===({'Expenses':'Cost','Total collected':'Payment'}[d.label]))}/>{entries(rows.filter(e=>d.label.startsWith('Still')?x.debt[e.c]>0&&['Sale','Repayment'].includes(e.kind):e.date===when&&({'Sales':['Sale'],'Paid at sale':['Sale'],'Repayments':['Repayment'],'Total collected':['Repayment','Sale'],'Expenses':['Expense'],'Estimated gross profit':['Sale']}[d.label]||[]).includes(e.kind)))}</>}{k==='More'&&<>{[2,4,5].map(j=><a key={j} className="wide outline" onClick={()=>open()} href={'#'+encodeURIComponent(pages[j])}>{pages[j]}</a>)}<button className="outline wide" onClick={()=>open({kind:'Switch'})}>Switch business</button><a href="#" className="wide">Back to website</a></>}{k==='Manual'&&<><button className="primary wide" onClick={()=>open(empty(s,'Order'))}>New order</button>{s.products.length>0&&<button className="outline wide" onClick={()=>draft()}>Product sale</button>}{jobs.length>0&&<button className="outline wide" onClick={()=>open(empty(s,'Payment'))}>Order payment</button>}{due>=0&&<button className="outline wide" onClick={()=>payment(due)}>Retail repayment</button>}<button className="outline wide" onClick={()=>draft({kind:'Expense'})}>Expense</button></>}{k === "Switch" && (
          <>
<p>Current shop: {s.name}</p>{['example','service','personal'].filter(a=>a!==mode).map(a=><button key={a} className="outline wide" onClick={()=>load(a)}>{a==='service'?'Studio demo':a==='personal'?'My business':'Example shop'}</button>)}






</>
        )}
        {k === "Reset" && (
          <>
            <p>
              Remove your changes to the example shop and return to opening
              stock. This cannot be undone.
            </p>
            {save("Reset example shop", () => {
              clean();
              commit(() => demo(), "Example reset");
            })}
          </>
        )}
        {k === "Customer" && (
          <>
            {field("Customer name", "alias", s.people[j])}
            {save("Save customer", () => {
              let alias = (d.alias ?? s.people[j] ?? "").trim();
              requireThat(
                alias &&
                  !s.people.some(
                    (n, i) =>
                      i !== j && alias.toLowerCase() === n.toLowerCase(),
                  ),
                "Use a unique customer name.",
              );
              let people = s.people.slice();
              people[j ?? people.length] = alias;
              commit((cur) => ({ ...cur, people }));
              C(j ?? people.length - 1);
              Q("");
              F(0);
            })}
          </>
        )}
        {(k === "Setup" || k === "Product") && (
          <>
            {k === "Setup" && field("Shop name", "shop")}
            {field("Product name", "title", original?.name)}{field("Low stock at (optional)","threshold",original?.threshold??"",true)}
            {original ? (
              <p>Unit: {original.unit}</p>
            ) : (
              <>
                {field("Sale unit", "unit", "crate")}
                {field("Opening stock", "opening", "", true)}
              </>
            )}
            {field(
              "Selling price ("+s.currency+")",
              "rate",
              original ? original.price / 100 : "",
              true,
            )}
            {!original && field("Unit cost (optional, ₦)", "cost", "", true)}
            {save(k === "Setup" ? "Open my shop" : "Save product", () => {
              let obj = {
                name: (d.title ?? original?.name ?? "").trim(),
                unit: original?.unit ?? (d.unit ?? "crate").trim(),
                threshold:d.threshold===''?undefined:d.threshold!=null?Number(d.threshold):original?.threshold,qty: original?.qty ?? Number(d.opening),
                price: d.rate == null ? original?.price : rate,
                cost: original?.cost ?? (d.cost ? price(d.cost) : null),
              };
              requireThat(
                obj.name &&
                  obj.unit &&
                  valid(obj.qty) && (obj.threshold==null||valid(obj.threshold)) &&
                  valid(obj.price, 1) &&
                  (obj.cost == null || valid(obj.cost)),
                "Check the name, unit, whole quantity and price.",
              );
              if (k === "Setup") {
                requireThat(
                  d.shop?.trim() && d.shop.trim() !== "Example shop",
                  "Choose a different shop name.",
                );
                commit(
                  () => ({
                    name: d.shop.trim(),
                    products: [obj],
                    people: [],
                    events: [],
                  }),
                  "Shop created",
                  "personal",
                );
              } else {
                let products = s.products.slice();
                requireThat(
                  !products.some(
                    (a, i) =>
                      i !== j &&
                      a.name.toLowerCase() === obj.name.toLowerCase(),
                  ),
                  "Product name already exists.",
                );
                products[j ?? products.length] = obj;
                commit((cur) => ({ ...cur, products }));
                P(j ?? products.length - 1);
                Q("");
                F(0);
              }
            })}
          </>
        )}
        {k === "Listening" && (
          <div className="voice">
            <Wave />
            <h2>00:{String(seconds).padStart(2, "0")} / 00:20</h2>
            <button
              className="primary wide"
              onClick={() => voice.current?.stop()}
            >
              <Square />
              Stop recording
            </button>
          </div>
        )}
        {k === "Type" && (
          <>
            <label>
              What happened?
              <textarea
                maxLength={600}
                rows={4}
                value={d.text}
                onChange={(e) => update({ text: e.target.value })}
              />
            </label>
<small>Local intent model · Limited English. Review every field.</small>{mode==='example'&&<button className="example" onClick={()=>update({text:'Mama T took five crates of eggs at six thousand each. She paid for three.'})}>Use sample sale</button>}{mode==='service'&&<div className="chips">{examples.steps.map((a,i)=><button key={i} onClick={()=>update({text:a.say})}>{['Order','Payment','Correction','Preview','Balance','Ambiguous'][i]}</button>)}</div>}{save('Check details',()=>interpret(d.text))}















            <button onClick={() => open({kind:"Manual"})}>Add manually</button>
          </>
        )}
        {k === "Clarify" && (
          <>
            <p>{d.text}</p>
            <p>Nothing saved. Balance: {money(before)}</p>
            {[d.paid, d.paid * 1000, null].map((a) => (
              <button
                className="outline wide"
                key={a}
                onClick={() =>
                  draft({ kind: "Repayment", c: d.c, amount: a ? a / 100 : "" })
                }
              >
                {a ? money(a) : "Enter another amount"}
              </button>
            ))}
          </>
        )}
        {k === "Answer" && (
          <>
            <h1>{money(before)}</h1>
            <p>{name(d.c)} still owes you.</p>
            <h3>How we got this</h3>
            {entries(
              rows.filter(
                (e) => e.c === d.c && ["Sale", "Repayment"].includes(e.kind),
              ),
            )}
          </>
        )}
        {k === "Receipt" && (
          <>
            <p>
              {e.memo ||
                (["Sale", "Repayment"].includes(e.kind)
                  ? name(e.c)
                  : "Stock")}{" "}
              · {dateLabel(e.date)}
            </p>
            {["Sale", "Restock"].includes(e.kind) && (
              <Row a={s.products[e.p].name} b={unit(s.products[e.p], e.q)} />
            )}
            {e.kind === "Sale" ? (
              <>
                <Row a="Total sale" b={money(e.q * e.price)} />
                <Row a="Paid at sale" b={money(e.paid)} />
                <Row
                  a="Unpaid at sale"
                  b={money(e.q * e.price - e.paid)}
                  cls="debt"
                />
              </>
            ) : (
              e.kind !== "Restock" && <Row a="Amount" b={money(e.paid)} />
            )}
            {rows.includes(e) && (
              <button
                className="outline wide"
                onClick={() =>
                  draft({ ...e, id: crypto.randomUUID(), fix: e.id })
                }
              >
                <Pencil />
                Correct entry
              </button>
            )}
          </>
        )}
        {(sale || pay || r || k === "Expense") && (
          <>
            {d.text && (
              <button
                className="example"
                onClick={() => open({ kind: "Type", text: d.text })}
              >
                {d.text}
                <Pencil />
              </button>
            )}
            {!d.fix && !d.text && !r && (
              <div className="filters">
                {(s.products.length?["Sale", "Repayment", "Expense"]:["Expense"]).map((t) => (
                  <button
                    key={t}
                    className={k === t ? "primary" : "outline"}
                    onClick={() =>
                      draft({
                        kind: t,
                        c: t === "Repayment" ? Math.max(0, due) : -1,
                      })
                    }
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
            {(sale || pay) && select("Customer", "c", s.people, sale)}
            {k === "Expense" && field("Description", "memo")}
            {(sale || r) && (
              <>
                {select(
                  "Product",
                  "p",
                  s.products.map((a) => a.name),
                )}
                {d.inferred && (
                  <small>
                    Check the product and price against your stock list.
                  </small>
                )}
                <div className="line pair">
                  {field("Quantity (" + prod.unit + "s)", "q", "", true)}
                  {sale &&
                    field("Price per " + prod.unit + " ("+s.currency+")", "rate", "", true)}
                </div>
              </>
            )}
            {!r &&
              field(
                pay
                  ? "Amount received ("+s.currency+")"
                  : sale
                    ? "Amount paid ("+s.currency+")"
                    : "Amount spent ("+s.currency+")",
                "amount",
                "",
                true,
              )}
            <hr />
            {sale && (
              <>
                <Row
                  a="Total sale"
                  b={valid(total) ? money(total) : "Check quantity"}
                />
                <Row
                  a="Still owed"
                  cls="debt"
                  b={
                    valid(total - amount)
                      ? money(total - amount)
                      : "Check payment"
                  }
                />
                <p className="mint">
                  Stock: {available} → {available - q} {prod.unit}s
                </p>
              </>
            )}
            {pay && (
              <>
                <Row a="Owed before" b={money(before)} />
                <Row
                  a="Owed after"
                  b={
                    valid(before - amount)
                      ? money(before - amount)
                      : "Check amount"
                  }
                />
              </>
            )}
            {d.fix && <small>The original stays in the correction log.</small>}
            {save(
              d.fix
                ? "Save correction"
                : sale
                  ? "Save sale"
                  : pay
                    ? "Save payment"
                    : r
                      ? "Save restock"
                      : "Save expense",
              () => {
                if (k === "Expense")
                  requireThat(d.memo?.trim(), "Enter a description.");
                let event = {
                  id: d.id,
                  kind: k,
                  fix: d.fix,
                  ...(k === "Expense" ? { memo: d.memo.trim() } : {}),
                  ...(sale || pay ? { c: d.c } : {}),
                  ...(sale || r ? { p: d.p, q } : {}),
                  ...(sale ? { price: rate } : {}),
                  ...(!r ? { paid: amount } : {}),
                };
                commit((cur) => post(cur, event));
              },
            )}
          </>
        )}
        {err && (
          <p role="alert" className="debt">
            {err}
          </p>
        )}
        <button className="wide" onClick={() => open()}>
          {["Answer", "Receipt"].includes(k)
            ? "Done"
            : k === "Listening"
              ? "Cancel"
              : "Discard"}
        </button>
      </>
    );
  }
}
createRoot(document.getElementById("root")).render(<App />);