import { reply } from "./threads.mjs";

export function orderOptions(jobs, name, money, dueOnly) {
  return jobs
    .filter((j) => !dueOnly || j.due > 0)
    .map((j) => [
      j.id,
      `${name(j.c)} · ${j.description} · ${j.date} · ${money(j.due, j.currency)} due`,
    ]);
}
export function correctPayment(d, jobs, name, aliases) {
  const current = jobs.find((j) => j.id === d.order);
  const due = jobs.filter((j) => j.due > 0);
  const list = due.filter((j) =>
    current
      ? current.c === j.c
      : !d.choices?.length || d.choices.includes(j.id),
  );
  const text = d.replyText || "";
  const next = {
    ...d,
    confirmed: false,
    explicit: false,
    allocations: {},
    replyText: "",
    text: d.text + " · " + text,
  };
  const phrase = text
    .trim()
    .toLowerCase()
    .replace(/[.!]+$/, "")
    .replace(/\s+/g, " ")
    .replace(/\b\d{1,3}(?:,\d{3})+\b/g, (amount) => amount.replaceAll(",", ""));
  if (
    /^(?:cancel|discard|forget|stop|leave|never mind|nevermind)(?: (?:it|that|am|this|the draft))?$/.test(
      phrase,
    )
  )
    return null;
  const negativeFirst = /^(?:no be|not) /.test(phrase);
  const parts = negativeFirst
    ? phrase
        .replace(/^(?:no be|not) /, "")
        .split(/, *(?:na )?| na /)
        .reverse()
    : phrase
        .replace(/^(?:no|actually)[, ]+/, "")
        .replace(/^(?:na|i meant|change (?:it )?to|for) /, "")
        .split(/[, ]+(?:not|no be) /);
  const names = (j) =>
    [name(j.c), ...(aliases?.[j.c] || [])].map((n) => n.trim().toLowerCase());
  function split(part) {
    if (jobs.some((j) => names(j).includes(part))) return [part];
    const match = part.match(
      /^(.+?)[, ]+(?:(?:paid|pay|don pay) )?(\d+(?:\.\d+)?k?)$/,
    );
    return match ? match.slice(1) : [part];
  }
  const [target, replacement] = split(parts[0]);
  const [rejected, removed] = split(parts[1] || "");
  if (
    removed ||
    replacement ||
    ((negativeFirst || parts.length > 1) && /\d/.test(phrase))
  )
    next.value = "";
  if (/\d/.test(phrase) && !jobs.some((j) => names(j).includes(target)))
    next.value = "";
  const exact = due.filter((j) => names(j).includes(target));
  function select(rows) {
    return {
      ...next,
      order: undefined,
      c: undefined,
      customer: undefined,
      choices: rows.map((j) => j.id),
      suggestion: true,
      question: "Which customer and order did you mean?",
    };
  }
  if (parts.length > 2 || (negativeFirst && !rejected)) return select(due);
  const expand = (v) =>
    v.endsWith("k") ? String(Number(v.slice(0, -1)) * 1000) : v;
  const numeric = (v) => /^\d+(?:\.\d+)?k?$/.test(v);
  if (
    !replacement &&
    !removed &&
    numeric(target) &&
    numeric(rejected) &&
    !jobs.some((j) => names(j).includes(target) || names(j).includes(rejected))
  ) {
    if (
      !Number(expand(target)) ||
      Number(expand(rejected)) !== Number(d.value) ||
      Number(expand(target)) === Number(expand(rejected))
    )
      return select(due);
    return { ...next, value: expand(target) };
  }
  if (
    rejected &&
    (!jobs.some((j) => names(j).includes(rejected)) ||
      exact.some((j) => names(j).includes(rejected)))
  )
    return select(due);
  if (replacement && !Number(expand(replacement))) return select(due);
  if (replacement && exact.length) next.value = expand(replacement);
  if (exact.length > 1) return select(exact);
  if (!exact.length && jobs.some((j) => names(j).includes(target)))
    return select(due);
  const partial = due.filter((j) => names(j).some((n) => n.includes(target)));
  if (!exact.length && partial.length) return select(partial);
  let result = {};
  if (!exact.length) {
    try {
      const input = phrase.replace(/^no[, ]+(?=(?:make (?:it|am) )?\d)/, "");
      result = reply(
        input,
        list.map((j) => j.description),
      );
      if (
        result.ordinal &&
        (current ||
          !d.choices?.length ||
          list.length !== d.choices.length ||
          list.some((j, i) => j.id !== d.choices[i]))
      )
        return select(list);
    } catch {
      return select(due);
    }
  }
  if (result.amount && !Number(expand(result.amount))) return select(due);
  if (result.amount)
    return {
      ...next,
      value: expand(result.amount),
      question: current ? undefined : "Which customer and order did you mean?",
    };
  const job = exact[0] || list[result.index];
  if (d.explicitCode && d.explicitCode !== job.currency)
    throw Error("Check the currency.");
  return {
    ...next,
    order: job.id,
    customer: name(job.c),
    c: job.c,
    currency: job.currency,
    choices: undefined,
    suggestion: false,
    question: next.value ? undefined : "How much did you receive?",
  };
}
