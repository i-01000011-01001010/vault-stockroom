// Asking prices and the currencies they are written in.
//
// Caps is built in. Every other currency (leader bobbleheads and whatever the owner adds) lives in the
// site settings, so one can be renamed or retired without touching a single item. An item's price is a
// mode ("all": every line, "any": the buyer picks one) and a list of lines, each an amount in a currency.

import { HttpError, str } from "./util.js";

export const CAPS = "caps";
export const MAX_LINES = 6;
export const MAX_AMOUNT = 1000000;
const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

export const DEFAULT_CURRENCIES = [{ id: "bobbles", name: "leader bobblehead", plural: "leader bobbleheads", enabled: true }];

/** The owner's currencies, or the starter set when none have been saved yet. */
export function currenciesOf(site) {
  const list = site && Array.isArray(site.currencies) ? site.currencies : DEFAULT_CURRENCIES;
  return list.map((c) => ({ id: c.id, name: c.name, plural: c.plural || c.name + "s", enabled: c.enabled !== false }));
}

function slug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "currency";
}

/** Validates the currency list from the settings page. Existing ids are kept, new ones are made here. */
export function cleanCurrencies(input, existingSite) {
  if (!Array.isArray(input)) return currenciesOf(existingSite);
  if (input.length > 12) throw new HttpError(400, "Twelve currencies at most.");
  const before = new Set(currenciesOf(existingSite).map((c) => c.id));
  const rows = [];
  const taken = new Set([CAPS]);
  for (const c of input) {
    if (!c || typeof c !== "object") continue;
    const name = str(c.name, 40, { required: true, label: "Currency name" });
    if (/^caps?$/i.test(name)) throw new HttpError(400, "Caps is built in, so it cannot be added as another currency.");
    const plural = str(c.plural, 40, { label: "Currency plural" }) || name + "s";
    const keep = typeof c.id === "string" && ID.test(c.id) && before.has(c.id) && !taken.has(c.id);
    if (keep) taken.add(c.id);
    rows.push({ id: keep ? c.id : "", name, plural, enabled: c.enabled !== false });
  }
  for (const r of rows) {
    if (r.id) continue;
    const base = slug(r.name);
    let id = base;
    for (let n = 2; taken.has(id); n++) id = base + "-" + n;
    taken.add(id);
    r.id = id;
  }
  return rows;
}

/** One item's price from admin input. Lines in unknown currencies or with no amount are dropped. */
export function cleanPrice(raw, currencies) {
  if (!raw || typeof raw !== "object") return null;
  const known = new Set([CAPS, ...currencies.map((c) => c.id)]);
  const lines = [];
  const seen = new Set();
  for (const l of Array.isArray(raw.lines) ? raw.lines.slice(0, 30) : []) {
    if (!l || typeof l.c !== "string" || !known.has(l.c) || seen.has(l.c)) continue;
    if (l.n === 0 || l.n === "" || l.n === null || l.n === undefined) continue;
    const n = Number(l.n);
    if (!Number.isInteger(n) || n < 0 || n > MAX_AMOUNT) throw new HttpError(400, "A price must be a whole number from 1 to 1,000,000.");
    if (n === 0) continue;
    seen.add(l.c);
    lines.push({ c: l.c, n });
  }
  if (lines.length > MAX_LINES) throw new HttpError(400, `At most ${MAX_LINES} price lines per item.`);
  if (!lines.length) return null;
  const out = { mode: raw.mode === "any" && lines.length > 1 ? "any" : "all", lines };
  // Resources and ammo are priced for a bundle: every "per" units. One means each.
  const per = raw.per === undefined || raw.per === null || raw.per === "" ? 1 : Number(raw.per);
  if (!Number.isInteger(per) || per < 1 || per > 9999) throw new HttpError(400, "\"For every\" must be a whole number from 1 to 9,999.");
  if (per > 1) out.per = per;
  return out;
}

/** Reads a stored price, tolerating anything odd. */
export function parsePrice(text) {
  if (!text) return null;
  try {
    const v = JSON.parse(text);
    if (!v || !Array.isArray(v.lines)) return null;
    const lines = v.lines.filter((l) => l && typeof l.c === "string" && Number.isInteger(l.n) && l.n > 0).map((l) => ({ c: l.c, n: l.n }));
    if (!lines.length) return null;
    const out = { mode: v.mode === "any" && lines.length > 1 ? "any" : "all", lines };
    if (Number.isInteger(v.per) && v.per > 1 && v.per <= 9999) out.per = v.per;
    return out;
  } catch {
    return null;
  }
}

/** Prices written before currencies existed: separate caps and bobblehead amounts. */
export function legacyPrice(caps, bobbles) {
  const lines = [];
  if (Number(caps) > 0) lines.push({ c: CAPS, n: Math.min(MAX_AMOUNT, Math.floor(Number(caps))) });
  if (Number(bobbles) > 0) lines.push({ c: "bobbles", n: Math.min(MAX_AMOUNT, Math.floor(Number(bobbles))) });
  return lines.length ? { mode: "all", lines } : null;
}

/** What visitors receive: only lines in caps or in currencies still switched on, with the words to use. */
export function publicPrice(price, currencies) {
  if (!price) return null;
  const byId = new Map(currencies.filter((c) => c.enabled).map((c) => [c.id, c]));
  const lines = [];
  for (const l of price.lines) {
    if (l.c === CAPS) lines.push({ c: CAPS, n: l.n, s: "cap", p: "caps" });
    else if (byId.has(l.c)) lines.push({ c: l.c, n: l.n, s: byId.get(l.c).name, p: byId.get(l.c).plural });
  }
  if (!lines.length) return null;
  const out = { mode: price.mode === "any" && lines.length > 1 ? "any" : "all", lines };
  if (price.per > 1) out.per = price.per;
  return out;
}
