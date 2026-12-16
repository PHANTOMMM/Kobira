import assert from "node:assert/strict";
import test from "node:test";
import { migrate, view } from "./global.mjs";
import { combine } from "./merge.mjs";

const book = (people, aliases = {}, products = []) => migrate({
  key: "v3:personal", name: "Shop", currency: "NGN", rev: 1,
  events: [], people, aliases, products,
});
const product = (name, aliases = []) => ({ name, aliases, unit: "box", price: 500, qty: 2 });

for (const [scenario, current, guest] of [
  ["customer alias", book(["Ada Okoro"], { 0: ["Ada"] }), book([" ADA "])],
  ["shared alias", book(["Ada"], { 0: ["Mama K"] }), book(["Kate"], { 0: ["Mama K"] })],
  ["extra spaces", book(["Ada Okoro"]), book(["Ada   Okoro"])],
  ["product alias", book([], {}, [product("Milk", ["Dairy"])]), book([], {}, [product("ＤＡＩＲＹ")])],
]) {
  test(`phone transfer blocks duplicate via ${scenario} in either direction`, () => {
    const before = structuredClone([current, guest]);
    assert.throws(() => combine(current, guest), /Possible duplicate/);
    assert.throws(() => combine(guest, current), /Possible duplicate/);
    assert.deepEqual([current, guest], before);
  });
}

test("distinct records retain aliases and stock; replay is blocked", () => {
  const current = book(["Ada"], { 0: ["Milk", ""] });
  const guest = book(["Kate"], { 0: ["Kay", " "] }, [product("Milk")]);
  const merged = combine(current, guest);
  assert.deepEqual(merged.people, ["Ada", "Kate"]);
  assert.deepEqual(merged.aliases[1], guest.aliases[0]);
  assert.deepEqual(view(merged).stock, [2]);
  assert.throws(() => combine(merged, guest), /Possible duplicate/);
});
