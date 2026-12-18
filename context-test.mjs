import test from "node:test";
import assert from "node:assert/strict";
import { interpret } from "./converse.mjs";
import { understand } from "./language.mjs";
import { reconstruct, reply } from "./threads.mjs";
import { correctPayment } from "./correction.mjs";
import { migrate } from "./global.mjs";
import { business } from "./orders.mjs";
const day = "2026-12-15";
const s = migrate(
  business("x", "Test", "Services", "NGN", "Africa/Lagos", "en-NG"),
);
s.people = ["Tola", "Amaka"];
s.aliases = { 0: ["Tee"] };
const before = structuredClone(s);
const say = (t) => interpret(s, t, day);
const chat = (text) => reconstruct(s, { name: "chat", text }, day);
test("completed colloquial payments, costs and balance questions", async () => {
  for (const t of [
    "Abeg, Tee don send me 12.5 kay o!",
    "I just got 12.5k from Tola",
    "Na Tola send me 12.5k",
    "Tola just dropped 12.5k",
    "Tola don transfer another 12.5k",
  ]) {
    const d = await understand(s, t, day);
    assert.deepEqual(
      [d.kind, d.customer, d.value, d.text],
      ["Payment", "Tola", "12500", t],
      t,
    );
  }
  assert.equal(say("I don spend 2k for fuel").description, "fuel");
  for (const t of [
    "How much Tola still dey owe me?",
    "Wetin remain for Tee",
    "How far with Amaka balance",
    "Tola balance nko",
    "Tola don pay?",
  ])
    assert.equal(say(t).kind, "Query", t);
  assert.deepEqual(s, before);
});
test("missing payment fields ask for exactly what is unknown", async () => {
  for (const t of [
    "She don pay 8k",
    "Dem don send 8k",
    "Received 8k",
    "Someone paid 8k",
    "Paid 8k for the dress",
  ]) {
    const d = say(t);
    assert.equal(d.customer, undefined, t);
    assert.match(d.question, /who/i);
    assert.equal(d.value, "8000");
    assert.equal((await chat(t))[0].kind, "Evidence");
  }
  for (const t of [
    "Tola don pay",
    "Tola paid the balance",
    "Tola paid in full",
  ]) {
    const d = say(t);
    assert.equal(d.value, "");
    assert.equal(d.customer, "Tola");
    assert.match(d.question, /how much/i);
    assert.equal((await chat(t))[0].kind, "Evidence");
  }
  assert.equal(say("Tola Rose paid 8k").customer, "Tola Rose");
  assert.equal(say("Received 8k from Amaka for the dress").customer, "Amaka");
  assert.equal(say("Tola or Amaka paid 8k").customer, undefined);
  assert.deepEqual(s, before);
});
test("uncertain, outgoing and conflicting transfers cannot become receipts", () => {
  for (const t of [
    "I sent 5k to Tola",
    "Tola paid Amaka 5k",
    "Tola paid 5k or 7k",
    "Tola paid about 5k",
    "Tola no send me 5k",
    "Tola dey pay 5k",
    "Tola said she paid 5k",
    "Tola paid 5k for testing only",
    "Tola paid 5k\nMake am 7k",
    "Tola paid 3 million",
    "Tola paid 10k plus 5k",
  ])
    assert.throws(() => say(t), undefined, t);
});
const jobs = ["Blue dress", "Gold dress", "Hair"].map((description, i) => ({
  description,
  c: i === 2 ? 1 : 0,
  id: `j${i}`,
  due: 2000000,
  currency: "NGN",
}));
const revise = (d, replyText) =>
  correctPayment({ ...d, replyText }, jobs, (i) => s.people[i], s.aliases);
test("follow-ups use only displayed open choices and clear stale questions", () => {
  const pending = { ...say("Tola don pay"), choices: ["j0", "j1"] };
  const d = revise(pending, "Na the second one");
  assert.equal(d.order, "j1");
  assert.match(d.question, /how much/i);
  for (const t of [
    "Abeg make am 8.5 kay",
    "It was 8500",
    "Na 8.5k she pay",
    "She paid 8.5k",
  ]) {
    const r = revise(d, t);
    assert.deepEqual(
      [r.order, r.value, r.confirmed, r.question],
      ["j1", "8500", false, undefined],
      t,
    );
  }
  assert.equal(revise(pending, "the blue one").order, "j0");
  assert.equal(revise(pending, "the dress").order, undefined);
  assert.equal(revise(d, "leave am"), null);
  assert.equal(revise(d, "second one").order, undefined);
  assert.throws(() => reply("third one", ["a", "b"]));
  assert.equal(revise(say("She paid 8k"), "Na Amaka").question, undefined);
  assert.deepEqual(s, before);
});
test("thread continuations require an adjacent same-day payment with a clear payer", async () => {
  const amounts = async (text) =>
    (await chat(text))
      .filter((r) => r.kind === "Payment")
      .map((r) => [r.customer, Number(r.value)]);
  assert.deepEqual(await amounts("Tola paid 8k\nAnother 2k\nShe don send 3k"), [
    ["Tola", 8000],
    ["Tola", 2000],
    ["Tola", 3000],
  ]);
  assert.deepEqual(await amounts("Tola paid 8k\nNo be 8k, na 6k"), [
    ["Tola", 6000],
  ]);
  assert.deepEqual(await amounts("Tola paid 8k\nNo be 8k"), []);
  assert.deepEqual(await amounts("Tola paid 8k\nAmaka called\nShe paid 2k"), [
    ["Tola", 8000],
  ]);
  assert.deepEqual(await amounts("Tola paid 8k\nShe go pay another 2k"), [
    ["Tola", 8000],
  ]);
  assert.deepEqual(
    await amounts(
      "14/12/2026, 10:11 - Tola: I don send 8k\n14/12/2026, 10:12 - Amaka: Another 4k",
    ),
    [["Tola", 8000]],
  );
  assert.deepEqual(s, before);
});
test("uncertain wording, pronouns and incomplete context never create an automatic match", async () => {
  const rows = await chat("Tola paid 8k\nAnother 2k");
  assert.equal(rows[1].ambiguous, true);
  assert.equal(rows[1].order, undefined);
  assert.equal(say("Tola paid 2.5 k").value, "2500");
  for (const t of [
    "Tola paid 10k or so",
    "Tola paid 10k for testing",
    "Tola paid 5k for Amaka",
    "Tola actually paid 8k not 6k",
    "Tola paid 0k",
    "Tola paid 20k but she no send am",
    "Tola never send 8k",
    "Tola paid 2.5k for 2 items",
  ])
    assert.throws(() => say(t), undefined, t);
  for (const t of [
    "He paid 5k",
    "My customer paid 5k",
    "That lady paid 5k",
    "Them don pay 5k",
    "The other one paid 5k",
  ])
    assert.equal(say(t).customer, undefined, t);
  assert.equal((await chat("Tola paid 8k\nActually 0k"))[0].kind, "Evidence");
  assert.equal(
    (await chat("Tola paid 8k\nNo be 7k na 9k"))[0].kind,
    "Evidence",
  );
  assert.deepEqual(s, before);
});
test("corrections do not carry over invalid amounts or old confirmations", () => {
  const selected = { ...say("Tola paid 8k"), order: "j0", confirmed: true };
  for (const t of [
    "No be 5k na 9k",
    "Make am 0k",
    "Make am 10k or 12k",
    "Na 6k?",
    "Make am 7k USD",
  ]) {
    const r = revise(selected, t);
    assert.equal(r.value, "", t);
    assert.equal(r.confirmed, false);
  }
});
test("direct continuations ask for confirmation, never a guessed customer", async () => {
  for (const t of [
    "Another 4k",
    "She paid another 4k",
    "E don send 4k",
    "Dem don pay 4k",
  ]) {
    const d = await understand(s, t, day);
    assert.deepEqual(
      [d.kind, d.customer, d.contextual, d.value],
      ["Payment", undefined, true, "4000"],
    );
    assert.match(d.question, /who/i);
  }
  assert.equal(say("How much she still dey owe?").contextual, true);
  assert.equal(say("Wetin remain?").kind, "Query");
  assert.equal(say("Tola don pay finish").value, "");
  assert.equal(say("I don collect 8k from Tee").customer, "Tola");
  assert.equal(say("I received 8k").customer, undefined);
  assert.equal(say("I received 8k").value, "8000");
  for (const text of ["He forwarded 8k", "Tola forwarded"]) {
    const { validateSuggestion } = await import("./language.mjs");
    assert.throws(() =>
      validateSuggestion(s, text, day, {
        kind: "Payment",
        wording: text.replace("forwarded", "paid"),
        evidence: [text],
      }),
    );
  }
});
test("unconfirmed and directionless amounts stay out of automatic payment drafts", async () => {
  for (const t of [
    "Tola no don send 8k",
    "Tola didnt pay 8k",
    "Tola didnt send 8k",
    "Tola no sent 8k",
    "Tola supposedly paid 8k",
    "Tola hasn’t sent 8k",
    "Tola paid 8k or 10k",
    "I think Tola paid 8k",
    "Tola paid 8k for Amaka today",
  ])
    assert.throws(() => say(t), undefined, t);
  assert.match(say("Paid 8k for the dress").question, /expense|spent/i);
  assert.equal(
    (await chat("Tola paid 8k\nNo be 8k na 8k"))[0].kind,
    "Evidence",
  );
  assert.equal(
    (await chat("Tola paid 8k\nNo be 8k na 0k"))[0].kind,
    "Evidence",
  );
  assert.deepEqual(s, before);
});
