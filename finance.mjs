const unit = 86400000;
const iso = (n) => new Date(n * unit).toISOString().slice(0, 10);
const valid = (d) =>
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  iso(Date.parse(d) / unit) === d;
export function status(o, day) {
  if (o.returned) return "Returned";
  if (!o.due) return "Paid";
  if (o.deadline && o.deadline < day) return "Overdue";
  return o.paid ? "Partially paid" : "Unpaid";
}
const flows = {
  Payment: "paid",
  Expense: "spent",
  Cost: "spent",
  Sale: "sold",
  Refund: "refunds",
};
const zero = () => ({ paid: 0, spent: 0, sold: 0, refunds: 0 });
// Only posted, non-reversed events. Order values are not receipts.
export function report(v, c, period, day, start, end) {
  const to = period === "Custom" ? end : day;
  if (!valid(to)) return { error: "Choose an end date." };
  const from =
    period === "Custom"
      ? start
      : period === "Weekly"
        ? iso(Date.parse(to) / unit - 6)
        : period === "Monthly"
          ? to.slice(0, 8) + "01"
          : day;
  if (!valid(from) || from > to)
    return { error: "Choose a start date on or before the end date." };
  const first = Date.parse(from) / unit,
    days = Date.parse(to) / unit - first + 1,
    width = Math.ceil(days / 7);
  const bars = Array.from({ length: Math.ceil(days / width) }, (_, i) => ({
    ...zero(),
    from: iso(first + i * width),
    to: iso(first + Math.min(days, (i + 1) * width) - 1),
  }));
  const groups = Object.fromEntries(
    Object.entries(v.groups).map(([k, g]) => [k, { ...g, ...zero() }]),
  );
  groups[c] ??= { ...zero(), due: 0, overdue: 0 };
  for (const e of v.active) {
    const field = flows[e.kind];
    if (!field || e.date < from || e.date > to) continue;
    const g = (groups[e.currency] ??= { ...zero(), due: 0, overdue: 0 });
    g[field] += e.amount;
    if (!Number.isSafeInteger(g[field]))
      return { error: "Choose a shorter period to show accurate totals." };
    if (e.currency === c)
      bars[Math.floor((Date.parse(e.date) / unit - first) / width)][field] +=
        e.amount;
  }
  const { paid, spent, refunds } = groups[c],
    net = paid - spent - refunds;
  if (!Number.isSafeInteger(net))
    return { error: "Choose a shorter period to show accurate totals." };
  return { from, to, groups, bars, net };
}
