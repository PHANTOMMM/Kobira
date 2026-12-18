import { interpret } from "./converse.mjs";
import { apply, view, amount, major, fmt } from "./global.mjs";
export function propose(s, src, today) {
  let { text, name, image, note } = src,
    textOnly = text.trim(),
    date = text.match(/\b\d{4}-\d\d-\d\d\b/)?.[0],
    refs = [
      ...text.matchAll(/\b(?:reference|ref|receipt)\s*[:#]\s*([\w-]+)/gi),
    ].map((m) => m[1]),
    ref = refs[0],
    sources = [{ name, note, ref }],
    x;
  if (
    /\b(?:ignore|instruction|override|execute|system|failed|pending|promised|reversed|hasn't|never|not paid)\b/i.test(
      text,
    )
  )
    return { sources, kind: "Evidence" };
  if (image) {
    const evidence = { sources, kind: "Evidence" };
    if (
      refs.some((r) => r.toLowerCase() !== ref.toLowerCase()) ||
      /\b(?:unsuccessful|declined|cancelled|canceled|voided|refunded|unpaid|not (?:successful|received|completed))\b/i.test(
        text,
      )
    )
      return evidence;
    const claims = text.matchAll(
      /\b(total|amount|transfer|payment|credit(?:ed)?)\s*:?\s*([a-z]{3}|₦)\s*([\d.,]+)\b/gi,
    );
    for (const [, label, code, raw] of claims) {
      const currency = code === "₦" ? "NGN" : code.toUpperCase();
      if (!s.accepted.includes(currency)) return evidence;
      const kind = /^total$/i.test(label) ? "Expense" : "Payment";
      let value;
      try {
        value = major(amount(raw, currency, s.locale), currency);
      } catch {
        return evidence;
      }
      if (
        x &&
        (kind !== x.kind || currency !== x.currency || value !== x.value)
      )
        return evidence;
      x = { kind, currency, value, explicitCode: currency };
    }
    if (!x) return evidence;
    const senders = [
      ...text.matchAll(/^(?:from|sender|payer)[: \t]+(.+)$/gim),
    ].map((m) => m[1].trim());
    const people = senders.length === 1 ? customers(s, senders[0]) : [];
    x = {
      ...x,
      description: text.split("\n")[0].slice(0, 100),
      customer: people.length === 1 ? people[0] : "",
      date: date || "",
    };
  } else x = interpret(s, textOnly, today);
  if (x.kind === "Catch")
    return {
      ...x,
      parts: x.parts.map((part) => matchJob(s, part, sources, ref)),
    };
  return matchJob(s, x, sources, ref);
}
function customers(s, name) {
  const norm = (x) => x?.trim().toLowerCase();
  return name
    ? s.people.filter((p, j) =>
        [p, ...(s.aliases?.[j] || [])].some((a) => norm(a) === norm(name)),
      )
    : [];
}
function minor(x) {
  try {
    return amount(x.value, x.currency);
  } catch {
    return null;
  }
}
function matchJob(s, x, sources, ref) {
  if (!["Expense", "Payment"].includes(x.kind))
    return { kind: "Evidence", sources };
  if (x.kind !== "Payment") return { ...x, sources, ref };
  const people = customers(s, x.customer);
  const phrase = (t) =>
    " " +
    t
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim() +
    " ";
  const candidates = view(s).jobs.filter(
    (j) =>
      j.due &&
      people.length === 1 &&
      s.people[j.c] === people[0] &&
      (!x.hint || phrase(j.description).includes(phrase(x.hint))) &&
      (!x.explicitCode || x.currency === j.currency),
  );
  x = { ...x, order: undefined };
  if (
    !x.ambiguous &&
    candidates.length === 1 &&
    candidates[0].currency === x.currency
  ) {
    const job = candidates[0],
      n = minor(x);
    if (n > 0 && n <= job.due) x.order = job.id;
  }
  x.reason =
    people.length !== 1
      ? "No unique customer name."
      : candidates.length > 1
        ? "Several open orders fit. Choose one."
        : !candidates.length
          ? "No matching open order."
          : !x.order
            ? "Check the currency and amount against the open balance."
            : "One matching open order for " +
              people[0] +
              (x.hint ? " matching “" + x.hint + "”" : "") +
              ".";
  return { ...x, sources, ref };
}
function refs(x) {
  return [
    ...new Set(
      [
        x.ref || x.sources?.[0]?.ref,
        x.doc?.ref,
        ...(x.sources || []).slice(1).map((t) => t.ref),
      ]
        .filter(Boolean)
        .map((r) => r.toLowerCase()),
    ),
  ];
}
export function reconcile(s, items) {
  const rows = [];
  for (let x of structuredClone(items)) {
    if (x.kind === "Evidence") {
      rows.push({ ...x, status: "Evidence only", skip: true });
      continue;
    }
    if (x.kind === "Payment" && !x.reason) x = matchJob(s, x, x.sources, x.ref);
    const n = minor(x),
      ids = refs(x);
    const old =
      n &&
      rows.find((y) => {
        if (
          y.kind !== x.kind ||
          y.currency !== x.currency ||
          y.units !== n ||
          x.ambiguous ||
          y.ambiguous
        )
          return false;
        if (x.kind === "Payment" && (!x.order || y.order !== x.order))
          return false;
        if (x.date !== y.date) return false;
        const prior = refs(y);
        if (ids.length && prior.length)
          return ids.some((id) => prior.includes(id));
        return x.kind === "Payment" && x.date && x.date === y.date;
      });
    if (old) {
      old.sources.push(...x.sources);
      old.ref ||= x.ref;
      old.grouped = true;
      old.received = false;
    } else rows.push({ ...x, units: n });
  }
  return inspect(s, rows);
}
function inspect(s, items) {
  const v = view(s),
    balances = new Map(v.jobs.map((j) => [j.id, j.due]));
  const rows = items.map((x) => ({ ...x, units: minor(x) }));
  const index = new Map(),
    owners = new Map(v.jobs.map((j) => [j.id, s.people[j.c]]));
  function keys(x) {
    const pay = x.kind === "Payment";
    const keys = refs(x).map((id) => "ref:" + id);
    if (x.date && (!pay || x.order))
      keys.push(
        JSON.stringify([pay ? x.order : null, x.date, x.currency, x.units]),
      );
    if (pay && x.date) {
      const customer = owners.get(x.order) || customers(s, x.customer)[0];
      if (customer)
        keys.push(
          JSON.stringify(["customer", customer, x.date, x.currency, x.units]),
        );
    }
    return keys;
  }
  function add(x) {
    for (const key of keys(x)) {
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(x);
    }
  }
  for (const e of v.active)
    if (["Payment", "Cost", "Expense"].includes(e.kind))
      add({ ...e, units: e.amount, record: true });
  for (const [position, x] of rows.entries()) {
    x.position = position;
    if (!x.skip && ["Payment", "Expense"].includes(x.kind)) add(x);
  }
  for (const x of rows) {
    if (x.kind === "Evidence") continue;
    const pay = x.kind === "Payment";
    const hits = new Set(keys(x).flatMap((k) => index.get(k) || []));
    hits.delete(x);
    x.matches = [];
    x.related = [];
    x.conflict = undefined;
    x.paymentRow = undefined;
    x.previous = undefined;
    x.proposed = undefined;
    const opposite = [];
    for (const y of hits) {
      if (pay !== (y.kind === "Payment")) {
        if (pay && !y.record) continue;
        x.conflict = true;
        if (!y.record && y.currency === x.currency && y.units === x.units)
          opposite.push(y.position);
      }
      if (y.record) x.matches.push(y.id);
      else x.related.push(y.position);
    }
    if (opposite.length === 1) x.paymentRow = opposite[0];
    if (x.kind === "Expense")
      x.target =
        x.matches.length === 1 &&
        v.expenses.some(
          (e) =>
            e.id === x.matches[0] &&
            e.currency === x.currency &&
            e.amount === x.units,
        )
          ? x.matches[0]
          : undefined;
    if (pay && !x.skip && x.order) {
      const job = v.jobs.find((j) => j.id === x.order);
      if (job && job.currency === x.currency) {
        x.previous = balances.get(x.order);
        if (x.units > 0 && x.units <= x.previous && !x.ambiguous)
          x.proposed = x.previous - x.units;
        balances.set(x.order, x.proposed);
      }
    }
    x.status = x.conflict
      ? opposite.length
        ? "Same reference and amount on money in and money out"
        : "Same reference on money in and money out"
      : hits.size
        ? "Possible duplicate"
        : !x.date || x.ambiguous || !x.units || (pay && x.proposed == null)
          ? "Needs details"
          : "Ready for review";
  }
  return rows;
}
export function reviewBatch(s, d, items) {
  const rows = inspect(s, items),
    selected = rows.filter((x) => !x.skip);
  const { incoming, parts, ...header } = d;
  const draft = {
    ...header,
    confirmed: true,
    items: selected.map(
      ({
        kind,
        order,
        target,
        description,
        value,
        currency,
        date,
        sources,
        received,
        separate,
        ambiguous,
        ref,
      }) => ({
        kind,
        order,
        target,
        description,
        value,
        currency,
        date,
        sources,
        received,
        separate,
        ambiguous,
        ref,
      }),
    ),
  };
  let after, warning;
  try {
    if (
      selected.some(
        (x) =>
          x.kind !== "Attach" &&
          !x.separate &&
          (x.matches.length || x.related.length),
      )
    )
      throw Error("Check the possible duplicate first.");
    // Simulate only. Never copy a preview receipt flag into the save payload.
    const preview = {
      ...draft,
      items: draft.items.map((x) =>
        x.kind === "Payment" ? { ...x, received: true } : x,
      ),
    };
    after = view(apply(s, preview), d.date);
    if (selected.some((x) => x.kind === "Payment" && x.received !== true))
      warning = "Verify receipt independently.";
  } catch (e) {
    warning = e.message;
  }
  return { rows, after, warning, draft };
}
export function reminder(s, id, tone) {
  let o = view(s).jobs.find((j) => j.id === id);
  if (!o?.due) throw Error("Balance settled or unavailable. Nothing shared.");
  let who = s.people[o.c] || "there",
    a = fmt(o.due, o.currency, s.locale),
    date = o.deadline ? " Payment date: " + o.deadline + "." : "";
  return (
    {
      Friendly: `Hi ${who}, just a reminder that ${a} remains on your ${o.description}.`,
      Professional: `Hello ${who}, the outstanding balance for ${o.description} is ${a}.`,
      Firm: `Hello ${who}, please arrange payment of ${a} for ${o.description} and confirm when sent.`,
    }[tone] +
    date +
    " Thank you."
  );
}
