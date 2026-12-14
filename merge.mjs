import { view } from "./global.mjs";
export function combine(current, guest) {
  const b = structuredClone(current),
    g = structuredClone(guest),
    a = view(b),
    v = view(g);
  if (
    g.key !== b.key ||
    g.key !== "v3:personal" ||
    g.events.length ||
    g.journal.length
  )
    throw Error(
      "Legacy guest books need an empty account. No records changed.",
    );
  const ids = new Set([...a.history.map((e) => e.id), ...(b.ops || [])]);
  if (
    [...v.history.map((e) => e.id), ...(g.ops || [])].some((id) => ids.has(id))
  )
    throw Error("Shared history detected. Do not import this copy twice.");
  const key = (x) => x.normalize("NFKC").trim().toLowerCase(),
    people = new Set(b.people.map(key)),
    products = new Set(b.products.map((p) => key(p.name)));
  if (
    g.people.some((n) => people.has(key(n))) ||
    g.products.some((p) => products.has(key(p.name)))
  )
    throw Error(
      "Possible duplicate customer or product. Compare the two lists. Merge blocked.",
    );
  for (const e of g.log) {
    if (e.c != null && e.c >= 0) e.c += b.people.length;
    if (e.p != null) e.p += b.products.length;
  }
  for (let i = 0; i < g.people.length; i++)
    if (g.aliases[i]) b.aliases[i + b.people.length] = g.aliases[i];
  b.people.push(...g.people);
  b.products.push(
    ...g.products.map((p) => ({ ...p, currency: p.currency || g.original })),
  );
  b.log.push(...g.log);
  b.ops = [...(b.ops || []), ...(g.ops || [])];
  b.accepted = [...new Set([...b.accepted, ...g.accepted])];
  b.rev++;
  const m = view(b);
  if (
    m.history.length !== a.history.length + v.history.length ||
    JSON.stringify(m.stock) !== JSON.stringify([...a.stock, ...v.stock])
  )
    throw Error("Check inventory and history");
  for (let [code, group] of Object.entries(m.groups))
    for (let k of ["paid", "sold", "due", "spent", "refunds"])
      if (group[k] !== (a.groups[code]?.[k] || 0) + (v.groups[code]?.[k] || 0))
        throw Error("Check currency balances");
  return b;
}
