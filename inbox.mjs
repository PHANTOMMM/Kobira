import { interpret } from "./converse.mjs";
import { view, amount, major, fmt, sharesReference } from "./global.mjs";
export function propose(s, src, today) {
  let { text, name, image, note } = src,
    textOnly = text.trim(),
    date = text.match(/\b\d{4}-\d\d-\d\d\b/)?.[0],
    refs = [...text.matchAll(/\b(?:reference|ref|receipt)\s*[:#]\s*([\w-]+)/gi)].map(m => m[1]),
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
    if (refs.some(r => r.toLowerCase() !== ref.toLowerCase()) ||
        /\b(?:unsuccessful|declined|cancelled|canceled|voided|refunded|unpaid|not (?:successful|received|completed))\b/i.test(text)) return evidence;
    const claims = text.matchAll(/\b(total|amount|transfer|payment|credit(?:ed)?)\s*:?\s*([a-z]{3}|₦)\s*([\d.,]+)\b/gi);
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
      if (x && (kind !== x.kind || currency !== x.currency || value !== x.value)) return evidence;
      x = { kind, currency, value, explicitCode: currency };
    }
    if (!x) return evidence;
    let people = s.people.filter(
      (p) =>
        text
          .toLowerCase()
          .split(/[^\p{L}\p{N}]+/u)
          .includes(p.toLowerCase()) ||
        text.toLowerCase().includes("from " + p.toLowerCase() + "\n"),
    );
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
function matchJob(s, x, sources, ref) {
  if (!["Expense", "Payment"].includes(x.kind))
    return { kind: "Evidence", sources };
  let jobs = view(s).jobs.filter(
    (j) =>
      j.due &&
      s.people[j.c]?.toLowerCase() === x.customer?.toLowerCase() &&
      (!x.hint || j.description.toLowerCase().includes(x.hint.toLowerCase())) &&
      (!x.explicitCode || x.currency === j.currency),
  );
  if (x.kind === "Payment" && jobs.length === 1) {
    x.order = jobs[0].id;
    x.currency = jobs[0].currency;
  }
  return { ...x, sources, ref };
}
export function reconcile(s, items) {
  let rows = [],
    v = view(s);
  for (let x of structuredClone(items)) {
    if (x.kind === "Evidence") {
      rows.push({ ...x, status: "Evidence only", skip: true });
      continue;
    }
    let n = amount(x.value, x.currency);
    let same = (y) =>
      y.currency === x.currency &&
      (!x.ref || !y.ref || x.ref === y.ref) &&
      ((x.date && x.date === y.date) || (x.ref && x.ref === y.ref));
    let pay = x.kind === "Payment";
    let old = rows.find(
      (y) =>
        y.kind === x.kind &&
        same(y) &&
        amount(y.value, y.currency) === n &&
        (pay ? x.order && y.order === x.order : x.ref && x.ref === y.ref),
    );
    if (old) {
      old.sources.push(...x.sources);
      continue;
    }
    let matches = v.active.filter(
      (e) =>
        e.currency === x.currency &&
        e.amount === n &&
        (sharesReference(x, e) ||
          same({ ...e, ref: e.doc?.ref || e.sources?.[0]?.ref })) &&
        (pay
          ? e.kind === "Payment" && x.order === e.order
          : ["Expense", "Cost"].includes(e.kind)),
    );
    x.matches = matches.map((e) => e.id);
    if (!pay && matches.length === 1) x.target = matches[0].id;
    x.status = matches.length
      ? "Possible duplicate"
      : !x.date || x.ambiguous || (pay && !x.order)
        ? "Needs details"
        : "Ready for review";
    rows.push(x);
  }
  for (const x of rows) {
    if (!x.ref || !['Expense','Payment'].includes(x.kind)) continue;
    const same = y => x.currency===y.currency && amount(x.value,x.currency)===(y.amount??amount(y.value,y.currency)) && [y.ref,y.doc?.ref,...(y.sources||[]).map(t=>t.ref)].some(r=>r && r.toLowerCase()===x.ref.toLowerCase());
    const candidates = x.kind==='Expense' ? rows.filter(y=>y.kind==='Payment' && same(y)) : [];
    if (candidates.length || v.active.some(y=> (x.kind==='Expense'?y.kind==='Payment':['Cost','Expense'].includes(y.kind)) && same(y))) {
      x.conflict=true;
      x.status='Same reference and amount on money in and money out';
      if(candidates.length===1) x.paymentRow=rows.indexOf(candidates[0]);
    }
  }
  return rows;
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
