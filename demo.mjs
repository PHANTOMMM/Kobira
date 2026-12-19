import { business } from "./orders.mjs";
import { apply, migrate } from "./global.mjs";
import { day } from "./ledger.mjs";
export const demoKey = "v3:demo";
const zone = "Africa/Lagos";
export function seedDemo(today = day(new Date(), zone)) {
  const date = (n) =>
    new Date(Date.parse(today) + n * 86400000).toISOString().slice(0, 10);
  let b = {
    ...migrate(
      business(demoKey, "Saffron Studio", "Services", "NGN", zone, "en-NG"),
    ),
    preset: "Mixed",
    accepted: ["NGN", "USD"],
    voice: "en-NG",
  };
  function add(n, kind, fields) {
    const id = crypto.randomUUID();
    b = apply(b, {
      key: demoKey,
      rev: b.rev,
      id,
      kind,
      date: date(n),
      currency: "NGN",
      expires: Date.now() + 60000,
      confirmed: true,
      ...fields,
    });
    return id + ":0";
  }
  for (const [description, value, stock] of [
    ["Silk scarf", "12000", "8"],
    ["Hair band", "3000", "16"],
    ["Canvas tote", "9000", "5"],
  ])
    add(-8, "Product", { description, value, stock, unit: "piece" });
  add(-6, "Order", {
    customer: "Sarah",
    description: "Wedding dress",
    value: "150000",
    deposit: "80000",
    costs: [{ amount: "25000", label: "Lace fabric" }],
    delivery: date(3),
    deadline: date(2),
  });
  add(-5, "Order", {
    customer: "Nneka",
    description: "Bridal alterations",
    value: "65000",
    deposit: "45000",
    deadline: date(-1),
  });
  add(-5, "Expense", { description: "Dispatch rider", value: "3000" });
  add(-4, "Sale", {
    product: 0,
    quantity: "1",
    paidUnits: "1",
    customer: "Yemi",
    delivered: true,
  });
  add(-3, "Booking", {
    customer: "Bola",
    description: "Personal styling",
    value: "60000",
    deposit: "30000",
    delivery: today,
    time: "14:30",
    zone,
  });
  add(-3, "Expense", { description: "Machine servicing", value: "5000" });
  add(-2, "Order", {
    customer: "Amira",
    description: "Pattern design",
    currency: "USD",
    value: "120",
    deposit: "70",
  });
  add(-2, "Order", {
    customer: "Chidi",
    description: "Trouser alterations",
    value: "12000",
    delivery: date(1),
  });
  add(-1, "Sale", {
    product: 1,
    quantity: "2",
    paidUnits: "2",
    customer: "Ife",
    delivered: true,
  });
  add(0, "Order", {
    customer: "Tomi",
    description: "Linen jacket",
    value: "50000",
    deposit: "15000",
    delivery: date(5),
  });
  const target = add(0, "Expense", { description: "Packaging", value: "2200" });
  add(0, "Correct", {
    target,
    reason: "Receipt shows NGN 2,000",
    value: "2000",
  });
  return b;
}
