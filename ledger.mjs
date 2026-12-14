export const day = (date = new Date(), timeZone="Africa/Lagos") =>
  date.toLocaleDateString("sv-SE", { timeZone });
export const demo = () => ({
  rev: 0,
  name: "Example shop",
  people: [
    "Mama T",
    "Aunty Bola",
    "Chidi Okafor",
    "Fatima Ali",
    "Emmanuel Ojo",
  ],
  products: [
    ["Eggs", "crate", 10, 600000, 480000],
    ["Rice", "bag", 12, 7500000],
    ["Cooking oil", "bottle", 2, 850000],
    ["Bottled water", "pack", 8, 300000],
    ["Noodles", "carton", 0, 950000],
  ].map(([name, unit, qty, price, cost]) => ({ name, unit, qty, price, cost })),
  events: [],
});
export function requireThat(ok, msg) {
  if (!ok) throw Error(msg);
}
export const valid = (n, min = 0) =>
  Number.isSafeInteger(n) && n >= min && n <= 1e12;
export function report(s, date = day(new Date(),s.zone)) {
  let stock = s.products.map((p) => p.qty),
    debt = s.people.map(() => 0),
    sales = 0,
    initial = 0,
    repay = 0,
    expense = 0,
    margin = 0,
    known = true;
  const replaced = new Set(s.events.map((e) => e.fix).filter(Boolean));
  let active = s.events
    .filter((e) => !replaced.has(e.id))
    .sort((a, b) => a.order - b.order);
  for (let e of active) {
    let { kind, c, p, q, paid, price, cost } = e,
      now = date === e.date;
    if (kind === "Sale") {
      let total = q * price;
      requireThat(
        valid(q, 1) &&
          valid(price, 1) &&
          valid(total, 1) &&
          valid(paid) &&
          paid <= total,
        "Check the quantity, price and payment.",
      );
      requireThat(stock[p] >= q, "Not enough stock. Check the quantity.");
      stock[p] -= q;
      if (paid < total) {
        requireThat(!!s.people[c], "Choose a customer for credit.");
        debt[c] += total - paid;
      }
      if (now) {
        sales += total;
        initial += paid;
        if (cost == null) known = false;
        else margin += q * (price - cost);
      }
    } else if (kind === "Repayment") {
      requireThat(
        valid(paid, 1) && debt[c] >= paid,
        "Payment exceeds the outstanding balance or is invalid. Check linked repayments first.",
      );
      debt[c] -= paid;
      if (now) repay += paid;
    } else if (kind === "Restock") {
      requireThat(valid(q, 1) && valid(stock[p] + q), "Enter whole units.");
      stock[p] += q;
    } else {
      requireThat(
        kind === "Expense" && valid(paid, 1),
        "Enter an expense amount.",
      );
      if (now) expense += paid;
    }
    requireThat(
      [
        sales,
        initial + repay,
        expense,
        ...debt,
        debt.reduce((a, b) => a + b, 0),
      ].every(Number.isSafeInteger),
      "Ledger limit reached.",
    );
  }
  return {
    stock,
    debt,
    active,
    sales,
    initial,
    repay,
    paid: initial + repay,
    expense,
    margin: known ? margin : null,
    total: debt.reduce((a, b) => a + b, 0),
  };
}
export function post(s, e) {
  requireThat(e.id, "Missing operation");
  if (s.events.some((x) => x.id === e.id)) return s;
  let old = e.fix && report(s).active.find((x) => x.id === e.fix);
  requireThat(!e.fix || old?.kind === e.kind, "Already corrected.");
  let next = {
    ...s,
    events: [
      ...s.events,
      {
        ...e,
        order: old?.order ?? s.events.length,
        date: old?.date ?? e.effective ?? day(new Date(),s.zone),currency:s.currency||"NGN",actor:"Owner",at:new Date().toISOString(),
        cost: old ? old.cost : s.products[e.p]?.cost,
      },
    ],
  };
  report(next);
  return next;
}
export function store(mode, change) {
  return new Promise((resolve, reject) => {
    let r = indexedDB.open("kobira-local-1", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("books");
    r.onerror = () => reject(Error("Storage unavailable"));
    r.onsuccess = () => {
      let db = r.result,
        tx = db.transaction("books", "readwrite"),
        os = tx.objectStore("books"),
        get = os.get(mode),
        out;
      get.onsuccess = () => {
        try {
          let cur = get.result ?? demo();
          out = change ? change(cur) : cur;
          if (change && out!==cur) {
 if(get.result && !cur.schema) os.put(cur,"backup-v1:"+mode);
            out = { ...out, schema:2, rev: cur.rev + 1 };
            os.put(out, mode);
          }
        } catch (e) {
          reject(e);
          tx.abort();
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve(out);
      };
      tx.onabort = () => {
        db.close();
        reject(Error("Not saved. Check browser storage."));
      };
    };
  });
}