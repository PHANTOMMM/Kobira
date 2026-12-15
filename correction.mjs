import { reply } from "./threads.mjs";

export function orderOptions(jobs, name, money, dueOnly) {
  return jobs.filter(j=>!dueOnly || j.due>0).map(j=>[j.id,
    `${name(j.c)} · ${j.description} · ${j.date} · ${money(j.due,j.currency)} due`]);
}
export function correctPayment(d, jobs, name, aliases) {
  const current = jobs.find(j => j.id === d.order);
  const due = jobs.filter(j => j.due > 0);
  const list = due.filter(j => current ? current.c === j.c :
    !d.choices?.length || d.choices.includes(j.id));
  const text = d.replyText || "";
  const next = { ...d, confirmed: false, explicit: false, allocations: {},
    replyText: "", text: d.text + " · " + text };
  const phrase = text.trim().toLowerCase().replace(/[.!]$/, "");
  if (/^(?:cancel|discard|forget|stop)(?: (?:it|that|am|this|the draft))?$/.test(phrase)) return null;
  const negativeFirst = /^no\s+be\s+/.test(phrase);
  const parts = negativeFirst
    ? phrase.replace(/^no\s+be\s+/, "").split(/[, ]+na\s+/).reverse()
    : phrase.replace(/^(?:no|actually)[, ]+/, "")
      .replace(/^(?:na|i meant|change (?:it )?to|for)\s+/, "")
      .split(/[, ]+(?:not|no\s+be)\s+/);
  const names = j => [name(j.c), ...(aliases?.[j.c] || [])].map(n => n.trim().toLowerCase());
  const split = part => jobs.some(j=>names(j).includes(part)) ? [part] : part.split(/\s+(?=\d+(?:\.\d+)?k?$)/);
  const [target, replacement] = split(parts[0]);
  const [rejected, removed] = split(parts[1] || '');
  if (removed || replacement || (parts.length > 1 && /\d/.test(phrase))) next.value = '';
  const exact = due.filter(j => names(j).includes(target));
  function select(rows) {
    return { ...next, order: undefined, c: undefined, customer: undefined,
      choices: rows.map(j => j.id), suggestion: true };
  }
  if (parts.length > 2 || (negativeFirst && !rejected)) return select(due);
  if (rejected && (!jobs.some(j => names(j).includes(rejected)) ||
    exact.some(j => names(j).includes(rejected)))) return select(due);
  if (replacement && exact.length) next.value = replacement.endsWith('k') ? String(Number(replacement.slice(0,-1))*1000) : replacement;
  if (exact.length > 1) return select(exact);
  const partial = due.filter(j => names(j).some(n => n.includes(target)));
  if (!exact.length && partial.length) return select(partial);
  let result = {};
  if (!exact.length) {
    try {
      result = reply(text, list.map(j => name(j.c) + " " + j.description));
    } catch {
      return select(due);
    }
  }
  if (result.amount) {
    const v = result.amount;
    return { ...next, value: v.endsWith("k") ? String(Number(v.slice(0, -1)) * 1000) : v };
  }
  const job = exact[0] || list[result.index];
  if (d.explicitCode && d.explicitCode !== job.currency) throw Error("Check the currency.");
  return { ...next, order: job.id, customer: name(job.c), c: job.c, currency: job.currency,
    choices: undefined, suggestion: false };
}
