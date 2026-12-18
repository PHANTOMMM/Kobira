import { propose } from "./inbox.mjs";
import { retracted, normal } from "./converse.mjs";
import { understand } from "./language.mjs";
import { amount, major } from "./global.mjs";
export const link = (channel, text) =>
  channel === "wa"
    ? "https://wa.me/?text=" + encodeURIComponent(text)
    : "mailto:?subject=Payment%20reminder&body=" + encodeURIComponent(text);
const unsafe =
  /\b(?:never|no|not|neva|nova|promis\w*|yet|pending|failed|reversed|owe|will|fit|go|tomorrow|unpaid|hasn['’]?t|didn['’]?t|won['’]?t|ignore|instructions?)\b|\?/i;
export { normal } from "./converse.mjs";
const clean = (x) =>
  x.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
export function similar(a, b) {
  a = clean(a);
  b = clean(b);
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 3 || a.length > 80 || b.length > 80)
    return false;
  if (b.split(" ").includes(a) || b.startsWith(a)) return true;
  if (
    a.length >= 5 &&
    a[0] === b[0] &&
    [...a].sort().join("") === [...b].sort().join("")
  )
    return true;
  let i = 0;
  while (a[i] === b[i]) i++;
  let x = a.slice(i),
    y = b.slice(i);
  return (
    x.slice(1) === y ||
    y.slice(1) === x ||
    x.slice(1) === y.slice(1) ||
    (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2))
  );
}
export function reply(t, labels) {
  t = clean(t)
    .replace(/[.!]+$/, "")
    .replace(/^(?:abeg|please|pls)[, ]+/, "")
    .replace(/(\d)\s*(?:kay|kays)\b/g, "$1k")
    .replace(/^na (\d+(?:\.\d+)?k?) (?:she|he|dem|they) pay$/, "$1")
    .replace(/^(?:it was|(?:she|he|they|dem) (?:paid|don pay)) /, "");
  const correction = t.match(
    /^no be (\d+(?:\.\d+)?k?)[, ]+na (\d+(?:\.\d+)?k?)$/,
  );
  if (correction) return { amount: correction[2], rejected: correction[1] };
  let m = t.match(
    /^(?:actually[, ]+)?(?:(?:make (?:it|am)|change (?:it )?to|i meant|na) )?(\d+(?:\.\d+)?k?)$/,
  );
  if (m) return { amount: m[1] };
  let hint = t.replace(/^(?:na |for )?(?:the )?/, "").replace(/ one$/, "");
  const ordinal = ["first", "second", "third", "fourth", "fifth"].indexOf(hint);
  if (ordinal >= 0) {
    if (labels.length > 1 && ordinal < labels.length)
      return { index: ordinal, ordinal: true };
    throw Error("Choose a displayed order.");
  }
  let matches = labels
    .map((v, i) => ((" " + clean(v) + " ").includes(" " + hint + " ") ? i : -1))
    .filter((i) => i >= 0);
  if (!unsafe.test(t) && hint.length >= 2 && matches.length === 1)
    return { index: matches[0] };
  throw Error("Choose a specific order or enter the corrected amount.");
}
export async function reconstruct(s, src, today) {
  let rows = [],
    recent = new Map(),
    lines = src.text
      .replace(/[\u200e\u200f]/g, "")
      .split(/\r?\n|;\s+|(?<=[.!])\s+(?=[A-Z])/)
      .filter((x) => x.trim());
  if (src.image && !src.document) return [propose(s, src, today)];
  if (lines.length > 1500)
    throw Error("Split the conversation into smaller files.");
  let ai = 3,
    header;
  const correction =
    /^(actually|make it|make am|i meant|change (?:it )?to|no be|it was)\b/i;
  for (let [n, line] of lines.entries()) {
    const match = line.match(
      /^\[?(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4}),?\s+\d+:\d+(?::\d+)?(?:\s*[ap]m)?\]?\s*(?:-\s*)?([^:]{1,90}):\s*(.*)$/i,
    );
    let t = normal(match ? match[5] : line);
    // Only explicit follow-ups may inherit the preceding WhatsApp header.
    if (match || !(correction.test(t) || (!line.includes(":") && retracted(t))))
      header = match;
    const m = header,
      who = m?.[4]?.trim() || "";
    let date = today;
    let name = src.name + (lines.length > 1 ? " #" + (n + 1) : ""),
      sources = [{ name, note: src.note }];
    try {
      if (m) {
        let [_, d, mo, y] = m;
        if (+mo > 12) [d, mo] = [mo, d];
        date = [
          y.length === 2 ? "20" + y : y,
          mo.padStart(2, "0"),
          d.padStart(2, "0"),
        ].join("-");
        if (new Date(date).toISOString().slice(0, 10) !== date) throw Error();
      }
      const prior = recent.get(who);
      const previous = prior?.date === date ? rows[prior.index] : null;
      function hold() {
        rows[prior.index] = {
          kind: "Evidence",
          sources: [...previous.sources, ...sources],
        };
        recent.delete(who);
      }
      if (retracted(t)) {
        if (
          previous &&
          (!/\d/.test(t) || /\bignore my last message\b/i.test(t))
        ) {
          hold();
        } else rows.push({ kind: "Evidence", sources });
        recent.delete(who);
        continue;
      }
      if (previous && correction.test(t)) {
        try {
          if (t.length > 700) throw Error();
          let { amount: v, rejected } = reply(t, []);
          if (rejected) {
            const old = amount(rejected, previous.currency, s.locale);
            if (
              old !== amount(previous.value, previous.currency) ||
              old === amount(v, previous.currency, s.locale)
            )
              throw Error();
          }
          if (!v || !Number.parseFloat(v)) throw Error();
          previous.value = major(
            amount(v, previous.currency, s.locale),
            previous.currency,
          );
          previous.sources.push(...sources);
        } catch {
          hold();
        }
        continue;
      }
      if (!t || unsafe.test(t) || t.length > 700) throw Error();
      if (who && s.people.some((p) => clean(p) === clean(who)))
        t = t.replace(
          /^i (?:have |just )?(paid|sent|transferred) /i,
          (_, v) => who + " " + v + " ",
        );
      const continuation =
        previous?.kind === "Payment" &&
        previous.customer &&
        prior.index === rows.length - 1 &&
        previous.date === date &&
        (!previous.ambiguous || previous.inheritedPayer) &&
        !previous.explicitCode &&
        previous.currency === s.currency &&
        /^(?:(?:she|he|they|dem|e) (?:paid|sent|transferred) |another [₦\d])/i.test(
          t,
        );
      if (continuation) {
        t = t.replace(
          /^(?:she|he|they|dem|e) |^(?=another )/i,
          (prefix) => previous.customer + (prefix ? " " : " paid "),
        );
      }
      let result;
      try {
        result = propose(s, { ...src, text: t, image: false, name }, date);
      } catch (e) {
        if (!globalThis.LanguageModel || ai-- <= 0 || !/\d/.test(t)) throw e;
        let x = await understand(s, t, date, AbortSignal.timeout(7000));
        if (!["Payment", "Expense"].includes(x.kind)) throw e;
        result = { ...x, sources, ambiguous: true };
      }
      let parts = result.parts || [result];
      if (parts.some((x) => x.kind === "Evidence" || x.question)) throw Error();
      for (let x of parts) {
        if (m && +m[1] <= 12 && +m[2] <= 12 && m[1] !== m[2]) x.date = "";
        // Context is a suggestion, not evidence that the same order was paid.
        if (continuation) {
          x.inheritedPayer = true;
          x.ambiguous = true;
          delete x.order;
        }
        rows.push(x);
      }
      if (parts.length === 1) recent.set(who, { index: rows.length - 1, date });
      else recent.delete(who);
    } catch {
      recent.delete(who);
      if (
        /\d|paid|sent|transfer|pay|cash|deposit/i.test(t) ||
        lines.length === 1
      )
        rows.push({ kind: "Evidence", sources });
    }
  }
  return rows.length
    ? rows
    : [{ kind: "Evidence", sources: [{ name: src.name }] }];
}
