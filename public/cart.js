const CART_KEY = "fo76camp_request_cart";

function cartLoad() {
  try {
    const raw = sessionStorage.getItem(CART_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function cartSave(list) {
  try { sessionStorage.setItem(CART_KEY, JSON.stringify(list)); } catch { /* storage unavailable, ignore */ }
}

// One line per item. Adding an item that is already there replaces its line, which is how
// customizing (a level and chosen mods) updates the same line instead of adding a second one.
function cartAdd(item) {
  const list = cartLoad();
  const line = { id: item.id, name: item.name };
  if (item.level) line.level = item.level;
  if (item.mods && item.mods.length) line.mods = item.mods;
  // The owner's asking price, kept only so the request page can suggest an offer. The server ignores it.
  if (item.price) line.price = item.price;
  if (item.max) {
    line.max = item.max;
    const had = list.find(i => i.id === item.id);
    line.qty = Math.min(item.max, (had && had.qty) || 1);
  }
  const at = list.findIndex(i => i.id === item.id);
  if (at >= 0) list[at] = line; else list.push(line);
  cartSave(list);
  return list;
}

// The detail lines under an item: its level and each chosen mod, one per line.
function itemDetailLines(item) {
  const out = [];
  if (item.level) out.push("Level: " + item.level);
  for (const m of item.mods || []) out.push((m.piece ? m.piece + " " : "") + m.slot + ": " + m.mod);
  return out;
}

function cartRemove(id) {
  const list = cartLoad().filter(i => i.id !== id);
  cartSave(list);
  return list;
}

function cartClear() {
  cartSave([]);
}

function cartIds() {
  return new Set(cartLoad().map(i => i.id));
}

// Items offered from the wanted board. Kept apart from the items being requested.
const OFFER_KEY = "fo76camp_request_offers";

function offersLoad() {
  try {
    const raw = sessionStorage.getItem(OFFER_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function offersSave(list) {
  try { sessionStorage.setItem(OFFER_KEY, JSON.stringify(list)); } catch { /* storage unavailable, ignore */ }
}

function offerAdd(item) {
  const list = offersLoad();
  if (!list.some(i => i.id === item.id)) {
    const line = { id: item.id, name: item.name };
    // Resources and ammo are offered by the amount, starting at what is wanted.
    if (item.stock) { line.stock = 1; line.qty = Math.max(1, item.want || 1); }
    list.push(line);
  }
  offersSave(list);
  return list;
}

function offerRemove(id) {
  const list = offersLoad().filter(i => i.id !== id);
  offersSave(list);
  return list;
}

function offersClear() {
  offersSave([]);
}

// One price line in words: "5,000 caps" or "1 leader bobblehead". The server supplies singular and plural.
function priceLineText(l) {
  return l.n.toLocaleString("en-US") + " " + (l.n === 1 ? l.s : l.p);
}

// A whole asking price: "5,000 caps and 2 leader bobbleheads", or "5,000 caps or 2 leader bobbleheads" when
// the buyer may pick one.
function priceText(p) {
  if (!p || !Array.isArray(p.lines) || !p.lines.length) return "";
  return p.lines.map(priceLineText).join(p.mode === "any" ? " or " : " and ");
}

// Prices on resources and ammo are for a bundle: "each" or "per 100".
function priceUnit(p) {
  if (!p || !p.per) return "";
  return p.per === 1 ? " each" : " per " + p.per.toLocaleString("en-US");
}
