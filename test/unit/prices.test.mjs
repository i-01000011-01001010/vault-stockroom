import test from "node:test";
import assert from "node:assert/strict";
import { cleanCurrencies, cleanPrice, parsePrice, publicPrice, currenciesOf, legacyPrice } from "../../src/prices.js";

const cur = currenciesOf({});

test("starter currencies include leader bobbleheads", () => {
  assert.deepEqual(cur.map((c) => c.id), ["bobbles"]);
});

test("a new currency gets an id and keeps existing ids", () => {
  const out = cleanCurrencies([{ id: "bobbles", name: "leader bobblehead", plural: "leader bobbleheads" }, { name: "Gold Bar" }], {});
  assert.equal(out[0].id, "bobbles");
  assert.equal(out[1].id, "gold-bar");
  assert.equal(out[1].plural, "Gold Bars");
  assert.equal(out[1].enabled, true);
});

test("caps cannot be added as a currency", () => {
  assert.throws(() => cleanCurrencies([{ name: "Caps" }], {}), /built in/);
});

test("prices are cleaned: unknown currencies and empty lines drop, bad amounts fail", () => {
  const p = cleanPrice({ mode: "any", lines: [{ c: "caps", n: 500 }, { c: "nope", n: 3 }, { c: "bobbles", n: 0 }, { c: "bobbles", n: 2 }] }, cur);
  assert.deepEqual(p, { mode: "any", lines: [{ c: "caps", n: 500 }, { c: "bobbles", n: 2 }] });
  assert.throws(() => cleanPrice({ lines: [{ c: "caps", n: 1.5 }] }, cur), /whole number/);
  assert.equal(cleanPrice({ lines: [] }, cur), null);
});

test("any with a single line becomes all, and per only sticks above one", () => {
  assert.equal(cleanPrice({ mode: "any", lines: [{ c: "caps", n: 5 }] }, cur).mode, "all");
  assert.equal(cleanPrice({ lines: [{ c: "caps", n: 5 }], per: 1 }, cur).per, undefined);
  assert.equal(cleanPrice({ lines: [{ c: "caps", n: 5 }], per: 100 }, cur).per, 100);
  assert.throws(() => cleanPrice({ lines: [{ c: "caps", n: 5 }], per: 0.5 }, cur), /For every/);
});

test("retired currencies are hidden from visitors but kept in storage", () => {
  const price = parsePrice(JSON.stringify({ mode: "all", lines: [{ c: "caps", n: 10 }, { c: "bobbles", n: 1 }] }));
  const off = cur.map((c) => ({ ...c, enabled: false }));
  assert.deepEqual(publicPrice(price, off).lines.map((l) => l.c), ["caps"]);
  assert.deepEqual(publicPrice(price, cur).lines.map((l) => l.c), ["caps", "bobbles"]);
  assert.equal(publicPrice(price, cur).lines[1].s, "leader bobblehead");
});

test("old caps and bobblehead amounts convert", () => {
  assert.deepEqual(legacyPrice(5000, 2).lines, [{ c: "caps", n: 5000 }, { c: "bobbles", n: 2 }]);
  assert.equal(legacyPrice(0, 0), null);
});
