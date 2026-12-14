const words =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(
    " ",
  );
export function parse(s, input) {
  let t = input
    .toLowerCase()
    .trim()
    .replace(/(\d),(?=\d{3})/g, "$1")
    .replace(/₦/g, "")
    .replace(/[.?!]+$/, "");
  let matches = s.people
    .map((n, i) => (t.includes(n.toLowerCase()) ? i : -1))
    .filter((i) => i >= 0);
  let c = matches[0];
  if (matches.length !== 1)
    throw Error("Use one saved customer name, or choose manual entry.");
  t = t
    .replace(s.people[c].toLowerCase(), "@")
    .replace(/\b[a-z]+\b/g, (w) =>
      words.includes(w) ? String(words.indexOf(w)) : w,
    )
    .replace(/(\d+) thousand\b/g, "$1000")
    .replace(/\s+naira\b/g, "");
  if (/^(how much does @ (still )?owe( me)?|@ balance)$/.test(t))
    return { kind: "Answer", c };
  let payment = t.match(
    /^@ paid (?:me )?(\d+)(?: off (?:her |his |the )?(?:debt|balance))?$/,
  );
  if (payment)
    return {
      kind: +payment[1] < 100 ? "Clarify" : "Repayment",
      c,
      paid: +payment[1] * 100,
    };
  let m = t.match(
    /^@ (?:took|bought) (\d+) crates?(?: of eggs?)?(?: at (\d+)(?: each)?)?[., ]+(?:and )?(?:(?:she|he) )?paid (for )?(\d+)(?: and will pay for (\d+) later)?$/,
  );
  let p = s.products.findIndex(
    (x) => x.name.toLowerCase() === "eggs" && x.unit === "crate",
  );
  if (
    !m ||
    p < 0 ||
    (!t.includes(" of egg") &&
      s.products.filter((x) => x.unit === "crate").length !== 1)
  )
    throw Error(
      "I couldn’t match one clear entry. Edit your words or use the manual form.",
    );
  let price = m[2] ? +m[2] * 100 : s.products[p].price;
  if (m[5] && (!m[3] || +m[4] + +m[5] !== +m[1]))
    throw Error("Check the paid and unpaid quantities.");
  if (!m[3] && +m[4] < 100) throw Error("Enter the full amount in naira.");
  return {
    kind: "Sale",
    p,
    c,
    price,
    q: +m[1],
    paid: +m[4] * (m[3] ? price : 100),
    paidUnits: m[3] ? +m[4] : null,
    inferred: !m[2] || !t.includes(" of egg"),
  };
}
