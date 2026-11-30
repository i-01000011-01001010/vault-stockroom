// Database helpers: reading everything, and building the public snapshot.
//
// The public page never queries the item tables. Every admin save rebuilds one
// JSON snapshot stored in the settings table, and the public API serves that
// single row (also edge-cached). That keeps database reads per visitor near zero.

import { nowIso } from "./util.js";
import { currenciesOf, parsePrice, publicPrice } from "./prices.js";

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

function parseJson(value) {
  if (value === null || value === undefined || value === "") return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function rowToItem(r) {
  const it = { id: r.id, section: r.section_id, name: r.name };
  if (r.tier !== null && r.tier !== undefined) it.tier = r.tier;
  if (r.material) it.material = r.material;
  const materials = parseJson(r.materials);
  if (materials) it.materials = materials;
  const appliesTo = parseJson(r.applies_to);
  if (appliesTo) it.appliesTo = appliesTo;
  const effects = parseJson(r.effects);
  if (effects) it.effects = effects;
  const categories = parseJson(r.categories);
  if (categories) it.categories = categories;
  if (r.notes) it.notes = r.notes;
  // Tradable: left out while it has not been checked, otherwise true or false.
  if (r.tradable === 0 || r.tradable === 1) it.tradable = r.tradable === 1;
  if (r.obtained_from) it.from = r.obtained_from;
  if (r.obtained_note) it.fromNote = r.obtained_note;
  return it;
}

function priceFields(r) {
  const p = parsePrice(r.price_json);
  return { priceMode: p ? p.mode : "all", priceLines: p ? p.lines : [], pricePer: p && p.per ? p.per : 1, priceNote: r.price_note || "" };
}

function withCurrencies(site) {
  return { ...site, currencies: currenciesOf(site) };
}

function sortItems(items, sectionOrder) {
  return items.sort(
    (a, b) =>
      (sectionOrder.get(a.section) ?? 99) - (sectionOrder.get(b.section) ?? 99) ||
      (a.tier ?? 0) - (b.tier ?? 0) ||
      collator.compare(a.name, b.name)
  );
}

/** Everything the admin needs: all sections, all items with the owner's state.
 *  Each table is read once with a plain scan and joined here, which costs fewer database reads than
 *  joining in SQL. With withDeleted the removed items come back too, as a short list. */
export async function loadAll(db, { withDeleted = false } = {}) {
  const [sections, site, itemRows, stateRows, version, modRows, modStateRows, modsVersion] = await db.batch([
    db.prepare("SELECT id, title, kind, sort, enabled FROM sections ORDER BY sort"),
    db.prepare("SELECT value FROM settings WHERE key = 'site'"),
    db.prepare("SELECT * FROM items"),
    db.prepare("SELECT item_id, learned, offering, qty_have, qty_want, price_json, price_note FROM item_state"),
    db.prepare("SELECT value FROM settings WHERE key = 'catalog_version'"),
    db.prepare("SELECT id, item_id, piece, slot, slot_sort, sort, name, learn, plan, loot_only, plan_id FROM gear_mods"),
    db.prepare("SELECT mod_id FROM mod_state WHERE learned = 1"),
    db.prepare("SELECT value FROM settings WHERE key = 'mods_version'"),
  ]);

  const state = new Map(stateRows.results.map((r) => [r.item_id, r]));
  const live = new Map();
  const removed = [];
  for (const r of itemRows.results) {
    if (r.deleted) removed.push({ id: r.id, name: r.name, section: r.section_id, source: r.source, version: r.catalog_version || "", from: r.obtained_from || "" });
    else live.set(r.id, r);
  }
  const planLearned = (planId) => {
    const p = planId && live.has(planId) ? state.get(planId) : null;
    return live.has(planId) ? !!(p && p.learned) : null; // null means no usable plan
  };

  const secList = sections.results.map((s) => ({ id: s.id, title: s.title, kind: s.kind, enabled: !!s.enabled }));
  const order = new Map(secList.map((s, i) => [s.id, i]));
  const list = [];
  for (const r of live.values()) {
    const s = state.get(r.id) || {};
    const pl = planLearned(r.plan_id);
    list.push({
      ...rowToItem(r),
      source: r.source,
      // A craftable that has a plan is known exactly when its plan is known.
      learned: pl === null ? !!s.learned : pl,
      ...(pl !== null ? { planId: r.plan_id } : {}),
      ...(r.variant_of ? { variantOf: r.variant_of } : {}),
      offering: !!s.offering,
      qtyHave: s.qty_have || 0,
      qtyWant: s.qty_want || 0,
      ...priceFields(s),
    });
  }
  sortItems(list, order);

  // Mods grouped per item, in slot order: [{ piece?, slot, mods: [{ id, n, l?, p?, k, lo? }] }]
  const known = new Set(modStateRows.results.map((r) => r.mod_id));
  const mods = modRows.results.slice().sort(
    (a, b) => (a.item_id < b.item_id ? -1 : a.item_id > b.item_id ? 1 : 0) || a.slot_sort - b.slot_sort || a.sort - b.sort
  );
  const gearMods = {};
  for (const r of mods) {
    const groups = (gearMods[r.item_id] ||= []);
    let g = groups[groups.length - 1];
    if (!g || g.slot !== r.slot || (g.piece || null) !== (r.piece || null)) {
      g = { slot: r.slot, mods: [] };
      if (r.piece) g.piece = r.piece;
      groups.push(g);
    }
    const pl = planLearned(r.plan_id);
    const m = { id: r.id, n: r.name, k: pl === null ? known.has(r.id) : pl };
    if (r.learn) m.l = r.learn;
    if (r.plan) m.p = r.plan;
    if (pl !== null) m.pid = r.plan_id;
    if (r.loot_only) m.lo = true;
    g.mods.push(m);
  }

  // A unique that is a variant of another weapon (a special version of the same gun) uses that weapon's mods.
  for (const it of list) {
    if (it.variantOf && gearMods[it.variantOf]) gearMods[it.id] = gearMods[it.variantOf];
  }

  const out = {
    sections: secList,
    site: withCurrencies(parseJson(site.results[0]?.value) || {}),
    items: list,
    gearMods,
    catalogVersion: version.results[0]?.value || "",
    modsVersion: modsVersion.results[0]?.value || "",
  };
  if (withDeleted) out.deleted = removed.sort((a, b) => collator.compare(a.name, b.name)).slice(0, 500);
  return out;
}

/** What visitors see: only enabled sections, only the fields the page needs. */
export async function buildSnapshot(db) {
  const all = await loadAll(db);
  // While the store is closed nothing is listed, so the items are not sent to visitors at all.
  const closed = !!(all.site.store && all.site.store.open === false);
  const enabled = closed ? [] : all.sections.filter((s) => s.enabled);
  const enabledIds = new Set(enabled.map((s) => s.id));
  // Plans and stock (resources, ammo) are long lists, so visitors only receive what is wanted or on offer.
  const sparseIds = new Set(enabled.filter((s) => s.kind === "plan" || s.kind === "stock").map((s) => s.id));
  const planIds = new Set(enabled.filter((s) => s.kind === "plan").map((s) => s.id));
  const stockIds = new Set(enabled.filter((s) => s.kind === "stock").map((s) => s.id));
  // The wanted board has its own switch on the Sections tab.
  const boardOn = !(all.site.wanted && all.site.wanted.enabled === false);
  const currencies = currenciesOf(all.site);
  const items = [];
  for (const it of all.items) {
    if (!enabledIds.has(it.section)) continue;
    const { learned, offering, qtyHave, qtyWant, priceMode, priceLines, pricePer, priceNote, source, tradable, ...rest } = it;
    // Something marked as not tradable stays in the admin but is never listed. On a plan the mark means the
    // item it crafts cannot be traded, so the plan itself is still listed with a note.
    const isPlan = planIds.has(it.section);
    if (tradable === false && !isPlan) continue;
    // Wanted: flagged by the owner. Things already owned can be wanted too (for trade, for a friend, for stock).
    // Stock is wanted by amount, even while some is on hand.
    const stock = stockIds.has(it.section);
    const want = boardOn && qtyWant > 0;
    if (sparseIds.has(it.section)) {
      if (!want && !offering) continue;
    }
    const out = { ...rest, available: offering };
    if (tradable === false && isPlan) out.noTrade = 1;
    if (qtyHave) out.qtyHave = qtyHave;
    if (want) out.want = stock ? qtyWant : 1;
    if (stock) out.stock = 1;
    // What the owner would like in return. Only sent for things that are on offer.
    if (offering) {
      const pp = publicPrice(priceLines.length ? { mode: priceMode, lines: priceLines, per: stock ? pricePer : 1 } : null, currencies);
      if (pp || priceNote) {
        out.price = {};
        if (pp) { out.price.mode = pp.mode; out.price.lines = pp.lines; if (stock) out.price.per = pp.per || 1; }
        if (priceNote) out.price.note = priceNote;
      }
    }
    // Visitors only see mods the owner has learned.
    const learnedGroups = (all.gearMods[it.id] || [])
      .map((g) => ({ ...g, mods: g.mods.filter((m) => m.k).map((m) => ({ id: m.id, n: m.n })) }))
      .filter((g) => g.mods.length);
    if (learnedGroups.length) out.gearMods = learnedGroups;
    items.push(out);
  }
  return {
    site: all.site,
    sections: enabled.map(({ id, title, kind }) => ({ id, title, kind })),
    items,
    migrations: await migrationCount(db),
    updatedAt: nowIso(),
  };
}

export async function storeSnapshot(db, snapshot) {
  const text = JSON.stringify(snapshot);
  // The version changes with every rebuild. Pages ask for the catalog by version, so a change
  // made in the admin reaches visitors on their next page load instead of after a cache timeout.
  const version = `${snapshot.migrations}-${Date.now()}`;
  await db.batch([
    db
      .prepare("INSERT INTO settings (key, value) VALUES ('public_snapshot', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .bind(text),
    db
      .prepare("INSERT INTO settings (key, value) VALUES ('snapshot_v', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .bind(version),
  ]);
  return text;
}

// ---------- snapshot upkeep ----------
//
// An admin change does not rebuild the snapshot on the spot. It only marks it out of date, and the next
// visitor request rebuilds it once. A burst of admin edits therefore costs one rebuild, not one per click,
// and a closed or quiet site costs none. If two requests notice at the same moment, one wins the right to
// rebuild and the other keeps serving the previous version.

let migCache = { n: 0, at: 0 };

/** How many migrations have run. The highest id is one row read, and it is remembered for 30 seconds. */
async function migrationCount(db) {
  if (migCache.n && Date.now() - migCache.at < 30000) return migCache.n;
  try {
    const r = await db.prepare("SELECT MAX(id) AS c FROM d1_migrations").first();
    migCache = { n: r && r.c ? r.c : 0, at: Date.now() };
  } catch {
    migCache = { n: 0, at: Date.now() };
  }
  return migCache.n;
}

/** Called after any admin change that visitors could see. */
export async function markSnapshotStale(db) {
  await db
    .prepare("INSERT INTO settings (key, value) VALUES ('snapshot_dirty', '1') ON CONFLICT(key) DO UPDATE SET value = '1'")
    .run();
}

async function rebuildSnapshot(db) {
  await db
    .prepare("INSERT INTO settings (key, value) VALUES ('snapshot_dirty', '0') ON CONFLICT(key) DO UPDATE SET value = '0'")
    .run();
  try {
    await storeSnapshot(db, await buildSnapshot(db));
  } catch (err) {
    await markSnapshotStale(db);
    throw err;
  }
}

/** The current snapshot version. Rebuilds first if it is missing, out of date after a migration,
 *  or marked stale by an admin change. */
export async function snapshotVersion(db) {
  const mc = await migrationCount(db);
  const [v, dirty] = await db.batch([
    db.prepare("SELECT value FROM settings WHERE key = 'snapshot_v'"),
    db.prepare("SELECT value FROM settings WHERE key = 'snapshot_dirty'"),
  ]);
  const have = v.results[0] && v.results[0].value;
  const current = !!have && have.startsWith(mc + "-");
  const stale = dirty.results[0] && dirty.results[0].value === "1";
  if (current && !stale) return have;

  if (current && stale) {
    // Only the request that flips the flag from 1 to 0 rebuilds. The rest keep the previous version.
    const claim = await db.prepare("UPDATE settings SET value = '0' WHERE key = 'snapshot_dirty' AND value = '1'").run();
    if (!claim.meta || claim.meta.changes !== 1) return have;
    try {
      await storeSnapshot(db, await buildSnapshot(db));
    } catch (err) {
      await markSnapshotStale(db);
      throw err;
    }
  } else {
    await rebuildSnapshot(db);
  }
  return (await db.prepare("SELECT value FROM settings WHERE key = 'snapshot_v'").first()).value;
}

/** One-row read for the public API; builds it on first use or after a migration. */
export async function getSnapshotText(db) {
  const mc = await migrationCount(db);
  const [v, t] = await db.batch([
    db.prepare("SELECT value FROM settings WHERE key = 'snapshot_v'"),
    db.prepare("SELECT value FROM settings WHERE key = 'public_snapshot'"),
  ]);
  const have = v.results[0] && v.results[0].value;
  const text = t.results[0] && t.results[0].value;
  if (have && text && have.startsWith(mc + "-")) return text;
  await rebuildSnapshot(db);
  return (await db.prepare("SELECT value FROM settings WHERE key = 'public_snapshot'").first()).value;
}

export function auditStatements(db, actor, action, detail) {
  return [
    db
      .prepare("INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)")
      .bind(nowIso(), actor, action, detail ? String(detail).slice(0, 500) : null),
    // keep the log from growing without bound
    db.prepare("DELETE FROM audit_log WHERE id <= (SELECT MAX(id) FROM audit_log) - 1000"),
  ];
}
