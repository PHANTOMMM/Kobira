import { day, requireThat as ok, report } from "./ledger.mjs";
import { business } from "./orders.mjs";
export const precision = {
    USD: 2,
    GBP: 2,
    EUR: 2,
    NGN: 2,
    GHS: 2,
    KES: 2,
    ZAR: 2,
    CAD: 2,
    AUD: 2,
    INR: 2,
    JPY: 0,
    KWD: 3,
    BHD: 3,
    CHF: 2,
    BRL: 2,
    AED: 2,
    SGD: 2,
    CNY: 2,
    MXN: 2,
  },
  codes = Object.keys(precision);
function digits(c) {
  ok(codes.includes(c), "Check currency.");
  return precision[c];
}
function safe(n) {
  ok(
    Number.isSafeInteger(n) && Math.abs(n) <= 900000000000000,
    "Amount outside safe limits.",
  );
  return n;
}
export function amount(v, c, locale = "en-US") {
  let t = String(v ?? "").trim(),
    p = digits(c),
    parts = new Intl.NumberFormat(locale).formatToParts(12345.6),
    sep = parts.find((a) => a.type === "decimal")?.value,
    group = parts.find((a) => a.type === "group")?.value;
  let kilo = /\s*(k|thousand)$/i.test(t);
  t = t.replace(/\s*(k|thousand)$/i, "");
  if (group && t.includes(group)) {
    const hint = p
      ? `Use "${sep}" as the decimal separator, e.g. 1${group}234${sep}56.`
      : `Use whole amounts for ${c}, e.g. 1${group}234.`;
    ok(
      !t
        .split(sep)
        .slice(1)
        .some((part) => part.includes(group)),
      hint,
    );
    let chunks = t.split(sep)[0].split(group);
    ok(
      /^\d{1,3}$/.test(chunks[0]) &&
        chunks.slice(1).every((x) => /^\d{3}$/.test(x)),
      "Check thousands separator. " + hint,
    );
    t = t.replaceAll(group, "");
  }
  let m = t.replace(sep, ".").match(/^(\d+)(?:\.(\d+))?$/);
  ok(m && t.length < 40, "Enter a nonnegative amount.");
  let dec = m[2] || "",
    scale = p + (kilo ? 3 : 0);
  ok(dec.length <= scale, "Too many decimal places for " + c);
  return safe(Number(BigInt(m[1] + dec.padEnd(scale, "0"))));
}
export function major(n, c) {
  let p = digits(c),
    v = String(Math.abs(safe(n))).padStart(p + 1, "0");
  return (n < 0 ? "-" : "") + (p ? v.slice(0, -p) + "." + v.slice(-p) : v);
}
export function fmt(n, c, locale = "en-US", { fixed = false } = {}) {
  let p = digits(c);
  return (
    c +
    " " +
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: fixed ? p : 0,
      maximumFractionDigits: p,
    }).format(major(n, c))
  );
}
const checkDate = (t) =>
  ok(
    /^\d{4}-\d\d-\d\d$/.test(t) &&
      new Date(t + "T12:00Z").toISOString().slice(0, 10) === t,
    "Check the calendar date.",
  );
export function migrate(raw, verified) {
  let s = structuredClone(raw);
  if (s.schema === 3) {
    view(s);
    return s;
  }
  let c = s.currency || verified;
  digits(c);
  ok(s.key, "Confirm the original business.");
  s.journal ??= [];
  s.currency = c;
  s.original = c;
  s.accepted = [
    ...new Set([
      c,
      ...[...s.journal, ...s.events, ...s.products].map((e) => e.currency || c),
    ]),
  ];
  s.accepted.forEach(digits);
  s.locale ||= "en-US";
  s.zone ||= "UTC";
  s.preset =
    { Products: "Retail", Services: "Client work", Both: "Mixed" }[s.type] ||
    "Mixed";
  s.schema = 3;
  s.log = [];
  s.dismissed ??= [];
  s.voice = s.locale;
  s.aliases ??= {};
  view(s);
  return s;
}
function hash(t) {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++)
    h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16);
}
export function backup(s) {
  let data = JSON.stringify(s);
  return JSON.stringify({ format: "Kobira/3", checksum: hash(data), data });
}
export function restore(t, key, verified) {
  ok(t.length < 20000000, "Backup too large.");
  let { format, checksum, data } = JSON.parse(t);
  ok(format === "Kobira/3" && hash(data) === checksum, "Damaged backup.");
  let s = JSON.parse(data, (k, v) => {
    ok(
      !["__proto__", "constructor", "prototype"].includes(k),
      "Invalid backup.",
    );
    return v;
  });
  if (
    key === "v3:personal" &&
    s.schema !== 3 &&
    (!s.key || s.key === "personal")
  ) {
    let copy = migrate({ ...s, key: "personal" }, verified);
    copy.previousKey = "personal";
    copy.key = key;
    view(copy);
    return copy;
  }
  ok(s.key === key, "Different business.");
  return migrate(s, verified);
}
function sources(s) {
  let events = [],
    balances = [];
  let replaced = new Set(s.events.map((e) => e.fix));
  for (let e of s.events
    .filter((e) => !replaced.has(e.id))
    .sort((a, b) => a.order - b.order)) {
    let x = {
      ...e,
      currency: e.currency || s.original,
      legacy: true,
      label: e.memo || e.kind,
    };
    if (e.kind === "Sale") {
      let total = safe(e.price * e.q);
      balances.push({ ...x, left: total - e.paid });
      events.push({
        ...x,
        kind: "Sale",
        order: e.id,
        amount: total,
        label: s.products[e.p].name,
        quantity: String(e.q),
        delivered: true,
      });
      if (e.paid)
        events.push({
          ...x,
          id: e.id + ":paid",
          order: e.id,
          kind: "Payment",
          amount: e.paid,
        });
    } else if (e.kind === "Repayment") {
      let left = e.paid;
      for (let a of balances.filter(
        (b) => b.c === e.c && b.currency === x.currency && b.left,
      )) {
        let n = Math.min(left, a.left);
        if (n)
          events.push({
            ...x,
            id: x.id + ":" + a.id,
            kind: "Payment",
            amount: n,
            order: a.id,
          });
        left -= n;
        a.left -= n;
      }
      ok(!left, "Legacy repayment needs allocation review.");
    } else events.push({ ...x, amount: e.paid || 0 });
  }
  return [
    ...events,
    ...s.journal.map((e) => ({
      ...e,
      legacy: true,
      currency: e.currency || s.original,
    })),
    ...s.log,
  ];
}
export function view(s, date = day(new Date(), s.zone)) {
  ok(
    s.schema === 3 &&
      [
        "Client work",
        "Bookings",
        "Retail",
        "Mixed",
        "Custom orders",
        "Something else",
      ].includes(s.preset) &&
      [
        s.events,
        s.journal,
        s.products,
        s.log,
        s.people,
        s.accepted,
        s.dismissed,
        s.ops ?? [],
        s.tools ?? [],
      ].every(Array.isArray) &&
      s.aliases &&
      Object.values(s.aliases).every(
        (a) => Array.isArray(a) && a.every((x) => typeof x === "string"),
      ) &&
      typeof s.name === "string" &&
      s.name.trim() &&
      s.people.every((v) => typeof v === "string") &&
      s.accepted.includes(s.currency) &&
      Number.isSafeInteger(s.rev),
    "Invalid business.",
  );
  new Intl.DateTimeFormat(s.locale, { timeZone: s.zone });
  s.accepted.forEach(digits);
  let history = sources(s),
    ids = new Set(),
    rev = new Set(),
    groups = {},
    jobs = [],
    expenses = [],
    stock = s.products.map((p) => {
      digits(p.currency || s.original);
      ok(
        typeof p.name === "string" &&
          p.unit &&
          safe(p.price) > 0 &&
          safe(p.qty) >= 0,
        "Invalid product",
      );
      return p.qty * 1000;
    });
  for (let e of history) {
    ok(
      e.id &&
        !ids.has(e.id) &&
        (!e.business ||
          e.business === s.key ||
          (e.legacy &&
            s.key === "v3:personal" &&
            e.business === "personal" &&
            s.previousKey === "personal")) &&
        [
          "Order",
          "Booking",
          "Sale",
          "Cost",
          "Expense",
          "Payment",
          "Reverse",
          "Restock",
          "Deliver",
          "Schedule",
          "Attach",
          "Milestone",
          "Refund",
          "Return",
        ].includes(e.kind),
      "Invalid event or duplicate ID.",
    );
    checkDate(e.date);
    digits(e.currency);
    ok(safe(e.amount) >= 0, "Negative entry");
    if (e.kind === "Reverse") {
      ok(
        ids.has(e.target) &&
          !rev.has(e.target) &&
          history.find((x) => x.id === e.target)?.kind !== "Reverse",
        "Already corrected.",
      );
      rev.add(e.target);
    }
    ids.add(e.id);
  }
  let active = history.filter((e) => !rev.has(e.id) && e.kind !== "Reverse");
  function group(c) {
    digits(c);
    return (groups[c] ??= {
      paid: 0,
      spent: 0,
      due: 0,
      overdue: 0,
      refunds: 0,
      sold: 0,
    });
  }
  for (let e of active) {
    let g = group(e.currency),
      today = e.date === date;
    if (["Sale", "Booking", "Order"].includes(e.kind)) {
      ok(
        e.amount > 0 && (s.people[e.c] || e.c === -1) && e.label,
        "Check client or order.",
      );
      let o = {
        ...e,
        id: e.order,
        description: e.label,
        paid: 0,
        due: e.amount,
        costs: {},
        history: history.filter((a) => a.order === e.order),
        amended: history.some(
          (a) => a.order === e.order && a.kind === "Reverse",
        ),
      };
      ok(o.id && !jobs.some((j) => j.id === o.id), "Duplicate order.");
      jobs.push(o);
      if (e.kind === "Sale" && today) g.sold += e.amount;
    }
    if (e.kind === "Payment" && today) g.paid += e.amount;
    if (e.kind === "Expense" || e.kind === "Cost") {
      expenses.push(e);
      if (today) g.spent += e.amount;
    }
    if (e.kind === "Refund" && today) g.refunds += e.amount;
    if (e.kind === "Restock") {
      stock[e.p] = safe(stock[e.p] + e.q * 1000);
    }
  }
  for (let e of active) {
    if (["Expense", "Restock", "Attach"].includes(e.kind)) continue;
    let o = jobs.find((j) => j.id === e.order);
    ok(o, "Missing order.");
    if (e.kind === "Payment") {
      ok(
        e.amount > 0 &&
          (e.currency === o.currency || (e.rate && e.applied > 0)),
        "Missing settlement rate.",
      );
      o.paid = safe(o.paid + (e.applied ?? e.amount));
    }
    if (e.kind === "Cost")
      o.costs[e.currency] = safe((o.costs[e.currency] || 0) + e.amount);
    if (e.kind === "Schedule")
      Object.assign(o, { delivery: e.delivery, time: e.time, zone: e.zone });
    if (e.kind === "Deliver") {
      ok(!o.delivered, "Already handed over");
      o.delivered = true;
    }
    if (e.kind === "Return") {
      ok(!o.returned && o.delivered, "Check return");
      o.returned = true;
    }
    if (e.kind === "Refund") {
      ok(e.currency === o.currency && e.amount <= o.paid, "Check refund");
      o.paid -= e.amount;
    }
  }
  for (let o of jobs) {
    let c = o.currency,
      g = group(c);
    if (o.returned) o.amount = 0;
    o.due = o.amount - o.paid;
    ok(
      o.due >= 0 && (!o.due || s.people[o.c]),
      "Overpayment or missing customer. Check later payments.",
    );
    g.due += o.due;
    if (o.deadline && o.deadline < date) g.overdue += o.due;
    if (o.p != null && o.delivered && !o.returned && !o.supplied) {
      let units = amount(o.quantity, "KWD");
      ok(units > 0 && stock[o.p] >= units, "Not enough stock.");
      stock[o.p] -= units;
      if (o.cost != null) {
        let cc = o.costCode || c,
          product = BigInt(units) * BigInt(o.cost);
        ok(product % 1000n === 0n, "Fractional cost needs rounding.");
        o.costs[cc] = safe((o.costs[cc] || 0) + Number(product / 1000n));
      }
    }
    o.contribution = Object.keys(o.costs).some((k) => k !== c)
      ? null
      : o.amount - (o.costs[c] || 0);
  }
  Object.values(groups).forEach((g) => Object.values(g).forEach(safe));
  return {
    jobs,
    active,
    expenses,
    history,
    groups,
    stock: stock.map((n) => n / 1000),
  };
}
export function sharesReference(x, y) {
  const refs = e => [e.ref, e.doc?.ref, ...(e.sources || []).map(t => t.ref)]
    .filter(Boolean).map(r => r.toLowerCase());
  const ids = refs(x);
  return ids.length > 0 && refs(y).some(r => ids.includes(r));
}
export function apply(book, d) {
  ok(
    d.key === book.key && d.id && d.confirmed,
    "Confirm in the correct business.",
  );
  if (book.ops?.includes(d.id)) return book;
  ok(
    d.rev === book.rev && d.expires > Date.now(),
    "Stale or expired draft. Reopen and check the records.",
  );
  ok(!d.ambiguous || d.explicit, "Confirm the currency and amount.");
  checkDate(d.date);
  if (d.kind === "Catch") {
    ok(
      Array.isArray(d.items) && d.items.length > 0 && d.items.length <= 30,
      "Choose items to review.",
    );
    let next = book;
    let seen = new Set();
    for (const x of d.items) {
      if (x.kind==='Attach' || x.separate===true) continue;
      const opposite = y => x.currency===y.currency &&
        (x.kind==='Payment' ? ['Expense','Cost'].includes(y.kind) : y.kind==='Payment') &&
        sharesReference(x, y) && amount(x.value,x.currency)===(y.amount??amount(y.value,y.currency));
      ok(!view(book).active.some(opposite) && !(x.kind==='Expense' && d.items.some(opposite)),
        'Same reference and amount. Keep one payment or confirm a separate entry.');
    }
    for (let [i, x] of d.items.entries()) {
      ok(
        ["Payment", "Expense", "Attach"].includes(x.kind) &&
          x.sources?.length &&
          x.currency &&
          x.date &&
          !x.ambiguous,
        "Complete every selected item.",
      );
      if (x.kind === "Payment")
        ok(x.order && x.received === true, "Verify receipt independently.");
      let sig = JSON.stringify([
        x.kind,
        x.order || x.target || x.description,
        x.currency,
        x.date,
        amount(x.value, x.currency),
      ]);
      ok(!seen.has(sig), "Review duplicate items.");
      seen.add(sig);
      let found = view(next).active.filter(
        (e) =>
          e.currency === x.currency &&
          e.amount === amount(x.value, x.currency) &&
          (e.date === x.date || sharesReference(x, e)) &&
          (x.kind === "Payment"
            ? e.kind === "Payment" && e.order === x.order
            : ["Cost", "Expense"].includes(e.kind)),
      );
      if (x.kind === "Attach")
        ok(
          view(next).expenses.some(
            (e) =>
              e.id === x.target &&
              e.currency === x.currency &&
              e.amount === amount(x.value, x.currency),
          ),
          "Check the original cost.",
        );
      else
        ok(
          !found.length || x.separate === true,
          "Check the possible duplicate first.",
        );
      const count = next.log.length;
      const op = d.id + "/" + i;
      ok(!next.ops.includes(op), "Duplicate source.");
      next = apply(next, {
        kind: x.kind,
        order: x.kind === "Payment" ? x.order : undefined,
        target: x.target,
        description: x.description,
        value: x.value,
        date: x.date,
        currency: x.currency,
        key: book.key,
        rev: next.rev,
        id: op,
        confirmed: true,
        expires: d.expires,
      });
      for (let e of next.log.slice(count)) {
        e.sources = x.sources.map(({ name, note, ref }) => ({
          name,
          note,
          ref,
        }));
        e.batch = d.id;
      }
    }
    next.rev = book.rev + 1;
    next.ops.push(d.id);
    view(next);
    return next;
  }
  let s = structuredClone(book),
    v = view(s),
    k = d.kind,
    c = d.currency,
    o = v.jobs.find((x) => x.id === d.order),
    prod = s.products[d.product],
    at = new Date().toISOString(),
    serial = 0;
  function add(kind, n, label, extra = {}) {
    let e = {
      kind,
      id: d.id + ":" + serial++,
      order: d.order,
      c: o?.c,
      currency: c,
      amount: safe(n),
      label,
      date: d.date,
      at,
      actor: "Owner",
      batch: d.id,
      business: s.key,
      ...extra,
    };
    ok(
      e.label?.trim() && s.accepted.includes(e.currency),
      "Check label and accepted currency.",
    );
    for (const field of Object.keys(e))
      if (e[field] === undefined) delete e[field];
    s.log.push(e);
    return e;
  }
  function positive(x, code = c) {
    let n = amount(x, code);
    ok(n > 0, "Enter a positive amount.");
    return n;
  }
  function client() {
    let name = d.customer?.trim();
    if (!name) return -1;
    let a = s.people.flatMap((p, i) =>
      p.toLowerCase() === name.toLowerCase() ? [i] : [],
    );
    if (d.newClient || !a.length) return s.people.push(name) - 1;
    ok(a.length === 1 || a.includes(d.c), "Select a client.");
    return a.length === 1 ? a[0] : d.c;
  }
  function schedule() {
    checkDate(d.delivery);
    ok(
      /^([01]\d|2[0-3]):[0-5]\d$/.test(d.time) && d.zone,
      "Enter time and zone.",
    );
    new Intl.DateTimeFormat("en", { timeZone: d.zone });
    ok(
      d.conflict ||
        !v.jobs.some(
          (j) =>
            j.id !== d.order &&
            j.delivery === d.delivery &&
            j.time === d.time &&
            j.zone === d.zone,
        ),
      "Booking conflict. Confirm the overlap or change time.",
    );
    return { delivery: d.delivery, time: d.time, zone: d.zone };
  }
  function line(p, q) {
    let n = amount(q, "KWD");
    ok(n > 0 && (p.fractional || n % 1000 === 0), "Check quantity and unit.");
    let total = BigInt(n) * BigInt(p.price);
    ok(total % 1000n === 0n, "Price needs rounding.");
    return safe(Number(total / 1000n));
  }
  if (k === "Settings") {
    for (let f of [
      "name",
      "currency",
      "zone",
      "locale",
      "voice",
      "accepted",
      "preset",
      "compact",
      "tools",
      "custom",
    ])
      if (d[f] != null) s[f] = d[f];
    s.accepted = [
      ...new Set([
        ...s.accepted,
        c,
        ...v.history.map((e) => e.currency),
        ...s.products.map((p) => p.currency || s.original),
      ]),
    ];
  } else if (k === "Dismiss") {
    s.dismissed.push(d.target);
  } else if (k === "Client") {
    ok(d.customer?.trim(), "Enter a name.");
    let i = client();
    s.aliases[i] = d.aliases ?? s.aliases[i] ?? [];
  } else if (k === "Product") {
    ok(
      d.description?.trim() && d.unit?.trim() && s.accepted.includes(c),
      "Enter product, unit and currency.",
    );
    let p = {
      name: d.description,
      variant: d.variant || "",
      aliases: d.aliases ?? prod?.aliases ?? [],
      unit: d.unit,
      qty: prod?.qty ?? Number(d.stock || 0),
      price: positive(d.value),
      currency: c,
      cost: d.cost ? positive(d.cost) : undefined,
      threshold:
        d.threshold !== "" && d.threshold != null
          ? Number(d.threshold)
          : undefined,
      fractional: !!d.fractional,
    };
    ok(
      p.threshold == null ||
        (Number.isSafeInteger(p.threshold) && p.threshold >= 0),
      "Check stock threshold.",
    );
    if (prod) s.products[d.product] = p;
    else s.products.push(p);
  } else if (k === "Restock") {
    ok(
      prod && Number.isSafeInteger(+d.quantity) && +d.quantity > 0,
      "Check product and whole units.",
    );
    add("Restock", 0, prod.name, { p: d.product, q: +d.quantity });
  } else if (["Sale", "Order", "Booking"].includes(k)) {
    let sale = k === "Sale",
      i = client(),
      id = d.id + ":0";
    ok(i >= 0 || sale, "Enter a customer.");
    if (d.delivery) checkDate(d.delivery);
    if (d.deadline) checkDate(d.deadline);
    if (sale)
      ok(
        prod && (prod.currency || s.original) === c,
        "Check product currency.",
      );
    let total = sale ? line(prod, d.quantity) : positive(d.value),
      dep = d.paidUnits ? line(prod, d.paidUnits) : amount(d.deposit || "0", c);
    ok(
      !d.paidUnits || !d.deposit || amount(d.deposit, c) === dep,
      "Conflicting payments.",
    );
    let part = prod && !d.supplied;
    if (part) line(prod, d.quantity);
    add(
      k,
      total,
      sale
        ? [prod.name, prod.variant].filter(Boolean).join(" ")
        : d.description,
      {
        order: id,
        c: i,
        delivery: d.delivery,
        deadline: d.deadline,
        terms: d.terms,
        brief: d.brief,
        quantity: d.quantity || "1",
        p: part ? d.product : undefined,
        cost: part ? prod.cost : undefined,
        costCode: part ? prod.currency || s.original : undefined,
        delivered: !!d.delivered,
        supplied: d.supplied,
        ...(k === "Booking" ? schedule() : {}),
      },
    );
    if (dep) add("Payment", dep, "Deposit", { order: id, c: i });
    for (let a of d.costs || []) {
      let code = a.currency || c;
      add("Cost", positive(a.value ?? a.amount, code), a.label, {
        order: id,
        c: i,
        currency: code,
      });
    }
  } else if (k === "Expense") {
    ok(!d.order || o, "Choose a valid job.");
    add(o ? "Cost" : "Expense", positive(d.value), d.description, {
      doc: d.doc,
    });
  } else if (k === "Attach") {
    ok(
      v.expenses.some((x) => x.id === d.target),
      "Expense not found",
    );
    add("Attach", 0, d.description || "Receipt", {
      target: d.target,
      doc: d.doc,
    });
  } else if (k === "Correct") {
    let old = v.active.find((e) => e.id === d.target);
    ok(
      old &&
        ["Cost", "Expense", "Payment", "Order", "Sale", "Booking"].includes(
          old.kind,
        ) &&
        !old.rate &&
        d.reason?.trim(),
      "Choose an active entry and give a reason.",
    );
    let {
      id,
      at: stamp,
      batch,
      actor,
      business,
      legacy,
      target,
      amount: n,
      kind,
      label,
      ...fields
    } = old;
    add("Reverse", n, label, {
      target: id,
      order: old.order,
      date: old.date,
      currency: old.currency,
      reason: d.reason,
    });
    let changes = {
      ...fields,
      target: id,
      reason: d.reason,
      currency: c,
      date: d.effective || old.date,
    };
    if (kind === "Payment") {
      ok(o && o.currency === c, "Check payment allocation.");
      changes.order = o.id;
      changes.c = o.c;
    }
    if (["Sale", "Booking", "Order"].includes(kind)) {
      if (d.customer) changes.c = client();
      if (d.quantity) {
        if (old.p != null) line(s.products[old.p], d.quantity);
        changes.quantity = d.quantity;
      }
      ok(
        c === old.currency ||
          !v.active.some((e) => e.order === old.order && e.kind === "Payment"),
        "Reallocate payments before changing currency.",
      );
    }
    add(kind, positive(d.value), label, changes);
  } else {
    ok(o, "Select a work item.");
    if (k === "Schedule") add(k, 0, "Rescheduled", schedule());
    else if (k === "Milestone") add(k, 0, d.description);
    else if (k === "Deliver") add(k, 0, "Handed over");
    else if (k === "Return") {
      ok(
        o.currency === c && o.kind === "Sale" && !o.history.some((e) => e.rate),
        "Check original sale.",
      );
      add(k, 0, "Returned");
      if (o.paid) {
        ok(d.refund, "Confirm the actual refund.");
        add("Refund", o.paid, "Refund");
      }
    } else if (k === "Settlement") {
      let n = positive(d.value),
        credit = positive(d.applied, o.currency),
        fee = amount(d.fee || "0", c);
      ok(
        c !== o.currency &&
          /^\d{1,12}(?:\.\d{1,8})?$/.test(d.rate) &&
          d.source?.trim(),
        "Provide a positive agreed rate and source.",
      );
      let [unit, f = ""] = d.rate.split("."),
        rate = BigInt(unit + f),
        den = 10n ** BigInt(f.length + digits(o.currency)),
        num = BigInt(credit) * rate * 10n ** BigInt(digits(c));
      ok(
        rate > 0 && (num + den / 2n) / den === BigInt(n),
        "Cash and allocation do not match the rate.",
      );
      add("Payment", n, "Settlement", {
        rate: d.rate,
        source: d.source,
        direction: c + " per " + o.currency,
        rounding: "half up",
        applied: credit,
        fee,
        settlement: d.id,
      });
      if (fee) add("Cost", fee, "Settlement fee", { settlement: d.id });
    } else if (k === "Undo") {
      let old = v.active.find(
        (e) => e.id === d.target && e.rate && e.order === o.id,
      );
      ok(old && d.reason?.trim(), "Check settlement and reason.");
      for (let e of v.active.filter((e) => e.settlement === old.settlement))
        add("Reverse", e.amount, e.label, {
          target: e.id,
          date: e.date,
          currency: e.currency,
          reason: d.reason,
        });
    } else if (k === "Payment") {
      ok(
        o.currency === c &&
          (!d.explicitCode || d.ambiguous || d.explicitCode === c),
        "Separate settlement required.",
      );
      const payment = positive(d.value);
      let remaining = payment;
      function checkSplit(target, n) {
        if (n <= target.due && (target === o || n < remaining)) return;
        const money = (value) => fmt(value, c, s.locale);
        throw Error(
          `Check the split: ${money(n)}. Balance due: ${money(target.due)}. ` +
          `Remaining payment: ${money(remaining)}.` +
          (n > target.due ? ` Over by ${money(n - target.due)}.` : "") +
          (target !== o ? ` Main order due: ${money(o.due)}.` : "") +
          (target !== o && n >= remaining ? " Leave some for the main order." : ""),
        );
      }
      for (let [id, value] of Object.entries(d.allocations || {})) {
        if (!value) continue;
        let target = v.jobs.find((j) => j.id === id);
        ok(
          target && target !== o && target.currency === c && target.c === o.c,
          "Check allocation and customer.",
        );
        let n = positive(value);
        checkSplit(target, n);
        remaining -= n;
        add(k, n, "Payment", { order: id });
      }
      if (remaining < payment) checkSplit(o, remaining);
      add(k, remaining, "Payment");
    } else throw Error("Read only or unsupported action.");
  }
  s.ops = [...(s.ops || []), d.id];
  s.rev++;
  view(s);
  return s;
}
export function estimate(v, target, rates, date) {
  checkDate(date);
  let totals = { paid: 0, spent: 0, due: 0, refunds: 0 },
    excluded = [];
  for (let [code, g] of Object.entries(v.groups)) {
    let r = code === target ? "1" : rates[code];
    if (!r) {
      for (let e of [
        ...v.active.filter(
          (e) =>
            e.date === date &&
            ["Payment", "Cost", "Expense", "Refund"].includes(e.kind),
        ),
        ...v.jobs.filter((j) => j.due),
      ].filter((e) => e.currency === code))
        excluded.push(e.label + " · " + code);
      continue;
    }
    ok(
      /^\d{1,12}(?:\.\d{1,8})?$/.test(r) && Number(r) > 0,
      "Use positive rates with up to 8 decimals.",
    );
    let [a, b = ""] = r.split("."),
      factor = BigInt(a + b) * 10n ** BigInt(digits(target)),
      den = 10n ** BigInt(b.length + digits(code));
    for (let k of Object.keys(totals))
      totals[k] = safe(
        totals[k] + Number((BigInt(g[k]) * factor + den / 2n) / den),
      );
  }
  return { totals, excluded };
}
export function readBook(key, change) {
  return new Promise((resolve, reject) => {
    let r = indexedDB.open("kobira-local-1", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("books");
    r.onerror = () => reject(Error("Storage blocked"));
    r.onsuccess = () => {
      let db = r.result,
        tx = db.transaction("books", change ? "readwrite" : "readonly"),
        os = tx.objectStore("books"),
        get = os.get(key),
        out;
      get.onsuccess = () => {
        try {
          let cur = get.result;
          out = change ? change(cur) : cur;
          if (change && out !== cur) {
            ok(out.key === key, "Wrong business");
            view(out);
            if (cur && cur.schema !== 3) os.put(cur, "before3:" + key);
            os.put(out, key);
          }
        } catch (e) {
          reject(e);
          tx.abort();
        }
      };
      tx.onabort = () => {
        db.close();
        reject(Error("Not saved. Transaction aborted."));
      };
      tx.oncomplete = () => {
        db.close();
        resolve(out);
      };
    };
  });
}
export function preview(o, val, percent = false) {
  let discount = percent
    ? Number((BigInt(o.amount) * BigInt(amount(val, "USD")) + 5000n) / 10000n)
    : amount(val, o.currency);
  ok(
    discount > 0 && discount <= o.due,
    "Check discount. A refund or credit would need separate handling.",
  );
  return {
    ...o,
    amount: o.amount - discount,
    due: o.due - discount,
    contribution: o.contribution == null ? null : o.contribution - discount,
  };
}
export function alerts(s, date) {
  let v = view(s, date),
    out = [],
    seen = new Set();
  for (let j of v.jobs) {
    let push = (key, title) =>
      out.push({
        id: key + j.id,
        order: j.id,
        title: title + " · " + j.description,
      });
    if (j.due && j.deadline && j.deadline < date)
      push("late", "Payment overdue");
    if (j.delivery === date && j.time) push("book" + date, "Booking today");
    if (
      j.due &&
      j.delivery >= date &&
      Date.parse(j.delivery) - Date.parse(date) <= 604800000 &&
      !j.delivered
    )
      push("soon" + j.delivery, "Upcoming delivery with balance");
    if (!Object.keys(j.costs).length && !j.returned)
      push("cost", "Any costs to record?");
  }
  for (let e of v.active) {
    let k = [e.order, e.date, e.amount, e.currency, e.label, e.kind].join("|");
    if (seen.has(k))
      out.push({
        id: "duplicate" + e.id,
        title: "Possible duplicate: " + e.label + "?",
        order: e.order,
        target: e.id,
      });
    seen.add(k);
  }
  s.products.forEach((p, i) => {
    if (p.threshold != null && v.stock[i] <= p.threshold)
      out.push({
        id:
          "low" +
          i +
          ":" +
          v.stock[i] +
          ":" +
          v.active.filter((e) => e.p === i).at(-1)?.id,
        title: "Low stock: " + p.name,
        product: i,
      });
  });
  return out.filter((a) => !s.dismissed.includes(a.id));
}
