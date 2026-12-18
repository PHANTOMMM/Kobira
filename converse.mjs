import { spokenAmounts } from "./orders.mjs";
import { codes, amount, major } from "./global.mjs";
import { requireThat as ok } from "./ledger.mjs";
// Supervised multinomial classifier with field-level safety gates.
const corpus = {
  Booking: "book appointment shoot reserve schedule session booked appointment",
  Order:
    "commissioned ordered approved project quote requested agreed ordered deposit delivery spent materials",
  Payment:
    "paid pay sent transferred settled received deposit another remitted wired paid",
  Sale: "bought purchased took sold units each bought handed",
  Expense: "spent paid for expense purchased on cost overhead spent fuel",
  Correct: "actually not instead correct amend wrong",
  Invoice: "generate create invoice bill invoice",
  Preview: "discount preview what if everyone discount",
  Query:
    "how much owe balance owes outstanding what left costs remain remaining",
};
const tokens = (t) => t.toLowerCase().match(/[\p{L}]+/gu) || [],
  vocab = new Set(tokens(Object.values(corpus).join(" "))),
  model = Object.entries(corpus).map(([k, t]) => [k, tokens(t)]);
export function classify(t) {
  let x = tokens(t).filter((a) => vocab.has(a));
  ok(x.length, "Please describe an order, sale, expense or payment.");
  return model
    .map(([k, a]) => [
      k,
      x.reduce(
        (n, w) =>
          n +
          Math.log(
            (1 + a.filter((z) => z === w).length) / (a.length + vocab.size),
          ),
        0,
      ),
    ])
    .sort((a, b) => b[1] - a[1])[0][0];
}
const words =
    "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(
      " ",
    ),
  names = {
    naira: "NGN",
    "₦": "NGN",
    "£": "GBP",
    "€": "EUR",
    pounds: "GBP",
    euros: "EUR",
    "₹": "INR",
  };
export const retracted = (t) =>
  /\b(?:reversed|reversal|refunded|bounced|sent (?:it|the money) back|na lie|ignore my last message|(?:payment|transfer) failed|wrong (?:chat|message)|just (?:kidding|joking)|cancel (?:that|it|am)|sent by mistake)\b/i.test(
    t,
  );
// Keep the evidence intact. Only rewrite completed actions, never promises.
export function normal(text) {
  if (/\n/.test(text)) return text;
  const t = text.trim().replace(/\s+/g, " ");
  if (
    /\b(?:no|never|not|neva|nova|wan|go|fit|yet|pending|failed|owe|will|tomorrow|unpaid|ignore|instructions?)\b|\?/i.test(
      t,
    )
  )
    return text;
  return t
    .replace(/^(?:abeg|please|pls|omo|hey|okay|ok)[, ]+/i, "")
    .replace(/\s+(?:o+|sha|abeg)[.!]*$/i, "")
    .replace(/\b(\d+)\s*(?:kay|kays)\b/gi, "$1k")
    .replace(
      /^na (.+?) (?:send|wire|transfer|pay|drop) (?:me )?(?=[₦\d])/i,
      "$1 paid ",
    )
    .replace(
      /\s+don (?:just )?(?:wire|send|transfer|pay|drop|settle)\b(?: me\b)?/i,
      " paid",
    )
    .replace(
      /\s+(?:wired|transferred|dropped|sent) (?:me )?(?=(?:another )?[₦\d])/i,
      " paid ",
    )
    .replace(
      /^i (?:don |just )?(?:got|collected|received|collect|receive) (?=.+ from )/i,
      "Received ",
    )
    .replace(/^i (?:just )?received /i, "Received ")
    .replace(/^i (?:don )?spend /i, "I spent ");
}
export function interpret(s, text, today) {
  ok(text?.trim() && text.length <= 700, "Enter a short description.");
  let raw = text
    .trim()
    .replace(/’/g, "'")
    .replace(/(^|[\s₦£€$₹])\.(?=\d)/g, "$10.");
  ok(
    !/\n\s*(?:actually|make it|make am|i meant|change to)\b/i.test(raw),
    "Review the corrected amount and currency in Catch-Up.",
  );
  if (!raw.includes("?") && !/\b(?:what if|suppose|imagine)\b/i.test(raw)) {
    ok(
      !/\b(?:hypothetically|for testing|no (?:send|transfer|wire|drop|settle)|dey (?:pay|send|transfer)|neva|nova|no gree|(?:wan|go|fit|wants? to)\s+(?:(?:still|soon)\s+)?(?:pay|send|wire|transfer|drop|settle))\b/i.test(
        raw,
      ),
      "No confirmed payment. Check the message.",
    );
    ok(
      !retracted(raw),
      "This may have been cancelled or reversed. Verify the payment first.",
    );
    ok(
      !/\b(?:promis\w*|hasn't|haven't|hasnt|not yet|unpaid|no\s+(?:(?:don|dey|yet)\s+)?(?:pay|paid)|didn't|won't|plans? to|going to|will|pending|failed|isn't|has not|hadn't|never)\b/i.test(
        raw,
      ) || /will pay for .* later/i.test(raw),
      "No confirmed payment. Check the message.",
    );
    let pair = raw.split(/\s+and\s+(?=(?:i|we) spent\b)/i);
    if (
      pair.length === 2 &&
      !/\b(?:ordered|approved|booked)\b/i.test(pair[0])
    ) {
      let parts = pair.map((x) => interpret(s, x, today));
      ok(
        parts[0].kind === "Payment" &&
          !parts[0].question &&
          parts[1].kind === "Expense",
        "Review the actions separately.",
      );
      return { kind: "Catch", parts, text, date: today };
    }
    if (/ yesterday[.!]?$/i.test(raw)) {
      let x = interpret(s, raw.replace(/ yesterday[.!]?$/i, ""), today);
      ok(
        ["Payment", "Expense"].includes(x.kind) && !x.dateHint,
        "Confirm the date manually.",
      );
      return {
        ...x,
        date: new Date(Date.parse(today + "T00:00:00Z") - 86400000)
          .toISOString()
          .slice(0, 10),
        dateHint: true,
        text,
      };
    }
    raw = raw.replace(
      /^(?:got|collected|took in)\s+(?=.+ from )/i,
      "Received ",
    );
  }
  raw = normal(raw);
  let t = spokenAmounts(raw.replace(/(\d+\.\d+) (?:thousand|k)\b/gi, "$1k"))
      .replace(/[.!?]+$/, "")
      .replace(/\s+/g, " "),
    kind = classify(t),
    ambiguous = false;
  const money = new RegExp(
    "\\b(?:" +
      codes.join("|") +
      "|naira|dollars?|pounds|euros)(?![a-z])|[₦£€$₹]",
    "gi",
  );
  let explicit = [];
  t = t
    .replace(money, (w) => {
      if (/dollars?|\$/i.test(w)) {
        let ds = s.accepted.filter((c) =>
          ["USD", "CAD", "AUD", "SGD"].includes(c),
        );
        ok(ds.length, "Enable a dollar currency first.");
        ambiguous ||= ds.length !== 1 || w === "$";
        explicit.push(ds[0]);
      } else explicit.push(names[w.toLowerCase()] || w.toUpperCase());
      return " ";
    })
    .replace(/\s+/g, " ")
    .trim();
  ok(
    new Set(explicit).size < 2,
    "Separate different currencies in manual review.",
  );
  let currency = explicit[0] || s.currency;
  ok(s.accepted.includes(currency), "Enable " + currency + " in settings.");
  const norm = (n) =>
    major(amount(n.replace(/[.,]$/, ""), currency, s.locale), currency).replace(
      /\.0+$/,
      "",
    );
  let d = {
    kind,
    text,
    currency,
    ambiguous,
    explicitCode: explicit[0],
    date: today,
  };
  let known = s.people.flatMap((p, i) =>
    [p, ...(s.aliases?.[i] || [])]
      .filter(
        (x) =>
          x &&
          (
            " " +
            t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ") +
            " "
          ).includes(" " + x.toLowerCase() + " "),
      )
      .map(() => p),
  );
  let customer = known.length === 1 ? known[0] : undefined;
  if (/\b(if|suppose|imagine|preview|would|could|might|what if)\b/i.test(t)) {
    if (/everyone paid/i.test(t)) return { ...d, kind: "Everyone" };
    let x = t.match(/(\d+(?:\.\d+)?k?)\s*(%)?\s*discount/i);
    ok(x, "Only a discount or all balances can be previewed.");
    return {
      ...d,
      kind: "Preview",
      customer,
      value: x[2] ? x[1] : norm(x[1]),
      percent: !!x[2],
    };
  }
  if (
    raw.includes("?") ||
    /^(how|what|wetin|is|did|when|who|has|show|check)\b|\bnko$/i.test(t)
  ) {
    ok(
      /owe|balance|paid|\bpay\b|remain|left|cost|outstanding/i.test(t),
      "Ask about a confirmed balance.",
    );
    return {
      ...d,
      kind: "Query",
      customer,
      contextual:
        !customer &&
        /\b(?:she|he|they|dem|her|his|their|him|that one|am)\b/i.test(t),
    };
  }
  if (kind === "Invoice" || /\binvoice\b/i.test(t))
    return { ...d, kind: "Invoice", customer };
  let nums = () =>
    [...t.matchAll(/\d[\d,.]*\d(?:k)?|\d[k]?/gi)].map((m) => norm(m[0]));
  if (/actually|correct|instead/i.test(t)) {
    ok(
      !/\b(?:paid|pay|received|sent|transferred)\b/i.test(t),
      "Which payment changed? Open its draft and enter the corrected amount.",
    );
    let a = nums();
    ok(a.length, "Which amount is correct?");
    return {
      ...d,
      kind: "Correct",
      customer,
      value: a[0],
      original: a[1],
      label: t.match(/^(?:the )?(.+?) for /i)?.[1],
      reason: "Corrected cost",
    };
  }
  ok(
    !/\b(?:also|delete|ignore|send|maybe|tomorrow|yesterday|not|never|might|cancel|will pay|didn.t)\b/i.test(
      t,
    ) && !/-\d/.test(t),
    "Check the date or separate these actions manually.",
  );
  let num = t.replace(/\b[a-z]+\b/gi, (w) =>
    words.includes(w.toLowerCase())
      ? String(words.indexOf(w.toLowerCase()))
      : w,
  );
  if (/\b(bought|took|sold|purchased)\b/i.test(t)) {
    let matches = s.products.flatMap((p, i) =>
      [p.name, ...(p.aliases || [])].some(
        (a) =>
          (
            " " +
            t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ") +
            " "
          ).includes(" " + a.toLowerCase().replace(/s$/, "") + " ") ||
          (
            " " +
            t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ") +
            " "
          ).includes(" " + a.toLowerCase().replace(/s$/, "") + "s "),
      )
        ? [i]
        : [],
    );
    let variants = matches.filter(
      (i) =>
        s.products[i].variant &&
        t.toLowerCase().includes(s.products[i].variant.toLowerCase()),
    );
    if (variants.length) matches = variants;
    let product = matches.length === 1 ? matches[0] : undefined,
      p = s.products[product],
      q = num.match(/(?:bought|took|purchased|sold)\s+(\d+(?:\.\d+)?)/i)?.[1],
      paid = num.match(/paid\s+(for )?(\d+(?:\.\d+)?k?)/i),
      price = num.match(/(?:at|for) (\d+(?:\.\d+)?k?) each/i)?.[1];
    ok(q, "Enter the quantity manually.");
    ok(
      !/\b(spent|plus|expense|ordered|refunded|returned)\b/i.test(num) &&
        (num.match(/\bpaid\b/gi) || []).length <= 1,
      "Separate the other action.",
    );
    ok(
      !/\b(?:at|for)\s+\d/i.test(
        num
          .replace(/paid for [\d.,]+/i, "")
          .replace(/(?:at|for) [\d.,]+k? each/i, ""),
      ),
      "Is that per unit or altogether? Check the catalog price and re-enter.",
    );
    ok(!/\bpaid\b/i.test(num) || paid, "Enter the payment explicitly.");
    if (p) {
      currency = p.currency || s.original;
      ok(
        !explicit.length || explicit[0] === currency,
        "Product currency conflicts with the message.",
      );
      ok(
        !price || amount(price, currency, s.locale) === p.price,
        "Price differs from the catalog. Check the unit price.",
      );
      let unit = num.split(q)[1]?.trim().split(" ")[0];
      if (/\bof\b/i.test(num) && unit)
        ok(
          unit.toLowerCase().replace(/s$/, "") ===
            p.unit.toLowerCase().replace(/s$/, ""),
          "Confirm the unit in the catalog.",
        );
    }
    return {
      ...d,
      kind: "Sale",
      currency,
      customer:
        customer ||
        t.split(/ (?:bought|took|purchased) /i)[0].replace(/^sold .+$/i, ""),
      product,
      quantity: q,
      paidUnits: paid?.[1] ? paid[2] : "",
      deposit: paid && !paid[1] ? norm(paid[2]) : "",
      question: !p
        ? "Choose the matching product and confirm its price."
        : !paid
          ? "Check whether the customer paid."
          : "",
    };
  }
  let expense = t.match(
    /^(?:i |we )?(?:spent|paid|expense)\s+([\d.,]+k?)\s+(?:on|for)\s+(.+)$/i,
  );
  if (expense && !/^paid /i.test(t)) {
    ok(!/\band\b.*\d/i.test(expense[2]), "Enter expenses separately.");
    return {
      ...d,
      kind: "Expense",
      description: expense[2],
      value: norm(expense[1]),
    };
  }
  let verb = t.match(
    /\b(ordered|booked|book|approved|commissioned|requested|reserve|schedule|agreed)\b/i,
  );
  if (verb) {
    let booking = /book|reserve|schedule/i.test(verb[1]),
      head = t.slice(0, verb.index).trim(),
      tail = t
        .slice(verb.index + verb[0].length)
        .trim()
        .replace(/^(?:a|an|the) /i, ""),
      price = tail.match(/\d+(?:[,.]\d+)*k?/i);
    ok(price, "Enter the agreed price.");
    let label = tail
        .slice(0, price.index)
        .replace(/ for $/i, "")
        .trim(),
      rest = tail.slice(price.index + price[0].length).trim();
    if (!label) {
      let part = rest.split(/(?:[.] | and | paid | for |$)/i)[0];
      label = part;
      rest = rest.slice(part.length);
    }
    if (!head) {
      let to = rest.match(/^\s*for (.+?)(?:[.,]| and |$)/i);
      head = to?.[1];
      if (to) rest = rest.slice(to[0].length);
    }
    let dep = rest.match(/(?:paid|deposit(?: of)?)\s+([\d.,]+k?)/i),
      delivery = rest.match(
        /next (sunday|monday|tuesday|wednesday|thursday|friday|saturday)/i,
      ),
      date = "";
    if (delivery) {
      let dt = new Date(today + "T12:00Z");
      dt.setUTCDate(
        dt.getUTCDate() +
          (([
            "sunday",
            "monday",
            "tuesday",
            "wednesday",
            "thursday",
            "friday",
            "saturday",
          ].indexOf(delivery[1].toLowerCase()) -
            dt.getUTCDay() +
            7) %
            7 || 7),
      );
      date = dt.toISOString().slice(0, 10);
    }
    let costs = [],
      spent = rest.split(/\bspent\s+/i)[1];
    if (spent) {
      for (let part of spent
        .replace(/ for (her|his|their) .+$/i, "")
        .split(/ and /i)) {
        let cost = part.match(/^([\d.,]+k?) on (.+)$/i);
        ok(cost, "Check each cost.");
        costs.push({ label: cost[2], value: norm(cost[1]), currency });
      }
    }
    let unknown = rest
      .split(/(?:i |we )?spent /i)[0]
      .replace(
        /(?:she |he |they )?(?:paid|deposit(?: of)?)\s+[\d.,]+k?(?: today)?/i,
        "",
      )
      .replace(/delivery (?:is )?next \w+/i, "")
      .replace(/(?:final )?payment is due on delivery/i, "")
      .replace(/\band\b|[.,\s]/gi, "");
    ok(
      !unknown && head && label,
      "Check the customer, order and remaining words manually.",
    );
    return {
      ...d,
      kind: booking ? "Booking" : "Order",
      customer: head,
      description: label,
      value: norm(price[0]),
      deposit: dep ? norm(dep[1]) : "",
      delivery: date,
      terms: /due on delivery/i.test(rest) ? "Due on delivery" : "",
      costs,
    };
  }
  let pay = t.match(
    /^another\b|\b(paid|pay|sent|transferred|wired|remitted|received|settled)\b/i,
  );
  if (pay) {
    const head = t
      .slice(0, pay.index)
      .trim()
      .split(/[.!]\s+/)
      .pop()
      .replace(/(?:\b(?:just|don|has|already|recently)\s*)+$/i, "")
      .trim();
    const tail = t.slice(pay.index + pay[0].length).trim();
    const received = /^received$/i.test(pay[0]);
    ok(
      !/^(?:i|we)$/i.test(head) &&
        !/^pay$/i.test(pay[0]) &&
        !/\b(?:no|didnt|supposedly|think|guess|probably|said|say|claims?|supposed|should|must|to|might|dey|wan|go|please|pls|and|later|million|billion|hundred|approximately|about|around)\b/i.test(
          t,
        ),
      "Was this money received or spent? Confirm the completed payment.",
    );
    const from = tail.match(/\bfrom (.+?)(?= for | today$|$)/i)?.[1];
    ok(!received ? !from : !head, "Who sent the payment?");
    const payer = received ? from : head;
    const exact = s.people.filter((p, i) =>
      [p, ...(s.aliases?.[i] || [])].some(
        (n) => n?.toLowerCase() === payer?.toLowerCase(),
      ),
    );
    const unnamed =
      !payer ||
      exact.length > 1 ||
      /\b(?:he|she|they|them|dem|e|the|that|my|him|her|someone|somebody|customer|client|or|either|person|guy|lady|from|na)\b/i.test(
        payer,
      ) ||
      !/^[\p{L}\p{M} .'-]+$/u.test(payer);
    const sender = unnamed ? undefined : exact[0] || payer;
    const missing =
      /^(?:(?:the |her |his |their )?(?:balance|rest|deposit)|finish|in full|me|today)?$/i.test(
        tail,
      );
    const value = tail.match(
      /^(?:me )?(?:another |extra |an extra )?([\d.,]+k?)(?= |$)/i,
    )?.[1];
    const rest = value
      ? tail.slice(tail.indexOf(value) + value.length).trim()
      : "";
    ok(
      missing ||
        (value &&
          nums().length === 1 &&
          /^(?:(?:from .+?|off (?:her |his |their )?(?:debt|balance)|for .+?|by transfer|in cash|today|again|now)(?: today)?)?$/i.test(
            rest,
          )),
      "How much did you receive? Enter one exact payment amount and currency.",
    );
    ok(
      !/\bfor /i.test(rest) ||
        !s.people.some((p, i) =>
          [p, ...(s.aliases?.[i] || [])].some(
            (n) =>
              n?.toLowerCase() ===
              rest
                .split(/\bfor /i)
                .pop()
                .replace(/ today$/i, "")
                .toLowerCase(),
          ),
        ),
      "Whose order should receive this payment?",
    );
    const total = missing ? "" : norm(value);
    ok(missing || Number(total) > 0, "How much did you receive?");
    ok(
      missing || explicit.length || Number(total) >= 100 || /\d+k/i.test(t),
      "Confirm the full amount and currency.",
    );
    const question = !sender
      ? missing
        ? "Who paid, and how much?"
        : !head && /^paid /i.test(t)
          ? "Who paid? If you spent this money, choose Expense instead."
          : "Who paid? Choose the customer and order."
      : missing
        ? "How much did you receive?"
        : undefined;
    const contextual =
      !sender && /^(?:she|he|they|dem|them|e|another)\b/i.test(t);
    return {
      ...d,
      kind: "Payment",
      customer: sender,
      value: total,
      question,
      contextual,
      hint: tail.match(/\bfor (?:the |her |his )?(.+?)(?: today)?$/i)?.[1],
    };
  }
  throw Error(
    "Could not confidently match this. Edit the wording or use Manual.",
  );
}
