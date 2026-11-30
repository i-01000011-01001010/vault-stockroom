import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { buildSnapshot, loadAll } from "../../src/db.js";
import { adminRoute } from "../../src/admin.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const migDir = path.join(here, "..", "..", "migrations");
const files = fs.readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort();

// A small stand-in for the D1 binding, backed by an in-memory SQLite database.
function d1(sqlite) {
  const make = (sql) => {
    let params = [];
    const st = {
      sql,
      bind(...p) { params = p; return st; },
      async first() { return sqlite.prepare(sql).get(...params) ?? null; },
      async all() { return { results: sqlite.prepare(sql).all(...params) }; },
      async run() { const r = sqlite.prepare(sql).run(...params); return { meta: { changes: r.changes } }; },
    };
    return st;
  };
  return {
    prepare: make,
    async batch(stmts) {
      const out = [];
      for (const s of stmts) out.push(/^\s*select/i.test(s.sql) ? await s.all() : await s.run());
      return out;
    },
  };
}

function build(upTo) {
  const sqlite = new DatabaseSync(":memory:");
  for (const f of files) {
    if (upTo && f > upTo) break;
    sqlite.exec(fs.readFileSync(path.join(migDir, f), "utf8"));
  }
  return sqlite;
}

const apply19 = (sqlite) => sqlite.exec(fs.readFileSync(path.join(migDir, "0019_item_info_and_cleanup.sql"), "utf8"));
const ids = (sqlite, sql) => sqlite.prepare(sql).all().map((r) => r.id);

test("the cleanup removes what should go, adds the helmet and renames the sections", () => {
  const sqlite = build("0018_rename_lucky_hit.sql");
  const gone = ["ar-forest-scout", "ar-urban-scout", "la-american-tank-helmet", "la-american-trucker-cap", "la-black-eyepatch", "ap-ghillie-suit", "ap-mercenary-outfit", "la-blue-ridge-caravan-coat", "la-pint-sized-phantom-outfit"];
  for (const id of gone) assert.ok(sqlite.prepare("SELECT 1 FROM items WHERE id = ?").get(id), id + " should exist before");
  apply19(sqlite);
  for (const id of gone) {
    assert.equal(sqlite.prepare("SELECT 1 FROM items WHERE id = ?").get(id), undefined, id + " should be gone");
    assert.equal(sqlite.prepare("SELECT 1 FROM item_state WHERE item_id = ?").get(id), undefined);
  }
  // The hood goes with the suit, but both plans stay, marked as crafting something that cannot be traded.
  assert.equal(sqlite.prepare("SELECT 1 FROM items WHERE id = 'ap-ghillie-suit-hood'").get(), undefined);
  assert.equal(sqlite.prepare("SELECT tradable FROM items WHERE id = 'pl-ghillie-suit-hood'").get().tradable, 0);
  // Crafted items outside the list are untouched.
  assert.ok(sqlite.prepare("SELECT 1 FROM items WHERE id = 'ap-trench-runners-hood'").get());
  const helmet = sqlite.prepare("SELECT * FROM items WHERE id = 'la-army-helmet'").get();
  assert.equal(helmet.section_id, "looted");
  assert.equal(helmet.tradable, 1);
  assert.equal(helmet.deleted, 0);
  const titles = Object.fromEntries(sqlite.prepare("SELECT id, title FROM sections").all().map((r) => [r.id, r.title]));
  assert.equal(titles.weapons, "CRAFTED WEAPONS");
  assert.equal(titles.armor, "CRAFTED ARMOR");
  assert.equal(titles.underarmor, "CRAFTED UNDERARMOR");
  assert.equal(titles.mods, "CRAFTED LEGENDARY MODS");
  assert.equal(titles.apparel, "CRAFTED APPAREL");
  const coat = sqlite.prepare("SELECT tradable, obtained_from, obtained_note FROM items WHERE id = 'ap-trench-runners-coat'").get();
  assert.equal(coat.tradable, 1);
  assert.equal(coat.obtained_from, "vendor");
  assert.match(coat.obtained_note, /stamps/);
  assert.equal(sqlite.prepare("SELECT tradable FROM items WHERE id = 'pl-mercenary-outfit'").get().tradable, 0);
  assert.equal(sqlite.prepare("SELECT tradable FROM items WHERE id = 'pl-ghillie-suit'").get().tradable, 0);
});

test("a section name you picked yourself is left alone", () => {
  const sqlite = build("0018_rename_lucky_hit.sql");
  sqlite.exec("UPDATE sections SET title = 'MY WEAPONS' WHERE id = 'weapons'");
  apply19(sqlite);
  assert.equal(sqlite.prepare("SELECT title FROM sections WHERE id = 'weapons'").get().title, "MY WEAPONS");
});

test("wants left on things already known are cleared, other wants stay", () => {
  const sqlite = build("0018_rename_lucky_hit.sql");
  const set = (id, learned, have, want) =>
    sqlite.prepare("INSERT INTO item_state (item_id, learned, qty_have, qty_want) VALUES (?, ?, ?, ?) ON CONFLICT(item_id) DO UPDATE SET learned = excluded.learned, qty_have = excluded.qty_have, qty_want = excluded.qty_want").run(id, learned, have, want);
  set("pl-boxing-glove", 1, 0, 1); // known plan, stale want
  set("pl-bow", 0, 0, 1); // plan not known, really wanted
  set("pl-baseball-bat", 0, 0, 0);
  set("ap-trench-runners-hood", 0, 0, 1); // craftable that follows a known plan
  set("pl-trench-runner-s-hood", 1, 0, 0);
  set("la-army-fatigues", 0, 2, 1); // owned loot with a want
  apply19(sqlite);
  const want = (id) => sqlite.prepare("SELECT qty_want FROM item_state WHERE item_id = ?").get(id).qty_want;
  assert.equal(want("pl-boxing-glove"), 0);
  assert.equal(want("pl-bow"), 1);
  assert.equal(want("ap-trench-runners-hood"), 0);
  assert.equal(want("la-army-fatigues"), 0);
});

test("the public list hides untradable items, keeps untradable plans with a note, and shows wanted things you own", async () => {
  const sqlite = build();
  const db = d1(sqlite);
  sqlite.exec("INSERT INTO settings (key, value) VALUES ('snapshot_dirty', '0') ON CONFLICT(key) DO NOTHING");
  const state = (id, learned, offering, have, want) =>
    sqlite.prepare("INSERT INTO item_state (item_id, learned, offering, qty_have, qty_want) VALUES (?, ?, ?, ?, ?) ON CONFLICT(item_id) DO UPDATE SET learned = excluded.learned, offering = excluded.offering, qty_have = excluded.qty_have, qty_want = excluded.qty_want").run(id, learned, offering, have, want);
  // An untradable craftable on offer must not show.
  sqlite.exec("UPDATE items SET tradable = 0 WHERE id = 'ap-trench-runners-hood'");
  state("ap-trench-runners-hood", 1, 1, 0, 0);
  // A tradable craftable on offer shows.
  state("ap-trench-runners-coat", 1, 1, 0, 0);
  // An untradable plan that is wanted still shows, with a note.
  state("pl-mercenary-outfit", 0, 0, 0, 1);
  // A looted piece you own and also want.
  state("la-army-fatigues", 1, 0, 1, 1);
  const snap = await buildSnapshot(db);
  const byId = new Map(snap.items.map((i) => [i.id, i]));
  assert.equal(byId.has("ap-trench-runners-hood"), false);
  assert.equal(byId.get("ap-trench-runners-coat").available, true);
  assert.equal(byId.get("ap-trench-runners-coat").from, "vendor");
  assert.equal(byId.get("pl-mercenary-outfit").noTrade, 1);
  assert.equal(byId.get("pl-mercenary-outfit").want, 1);
  assert.equal(byId.get("la-army-fatigues").want, 1);
  assert.equal("tradable" in byId.get("ap-trench-runners-coat"), false, "the raw tradable flag is not sent to visitors");
  // The admin still sees everything, including the untradable item.
  const all = await loadAll(db);
  assert.equal(all.items.find((i) => i.id === "ap-trench-runners-hood").tradable, false);
});

// Calls the admin API the way the page does.
async function admin(db, method, route, body) {
  globalThis.caches = { default: { delete: async () => true } };
  const url = new URL("http://localhost:8787" + route);
  const req = new Request(url, {
    method,
    headers: { origin: url.origin, "x-requested-with": "vault-stockroom", "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  try {
    const res = await adminRoute(req, { DB: db, DEV_ADMIN: "1" }, url, { waitUntil() {} });
    return { status: res.status, body: await res.json().catch(() => null) };
  } catch (e) {
    // The app turns these into an error response one level up.
    if (typeof e.status === "number") return { status: e.status, body: { error: e.message } };
    throw e;
  }
}

test("saving item info validates its input and sticks", async () => {
  const sqlite = build();
  const db = d1(sqlite);
  let r = await admin(db, "PUT", "/api/admin/items/ap-trench-runners-hood/info", { tradable: false, obtainedFrom: "first", obtainedNote: "  free with the subscription  " });
  assert.equal(r.status, 200);
  const row = sqlite.prepare("SELECT tradable, obtained_from, obtained_note FROM items WHERE id = 'ap-trench-runners-hood'").get();
  assert.deepEqual({ ...row }, { tradable: 0, obtained_from: "first", obtained_note: "free with the subscription" });
  r = await admin(db, "PUT", "/api/admin/items/ap-trench-runners-hood/info", { tradable: null, obtainedFrom: "" });
  assert.equal(r.status, 200);
  assert.equal(sqlite.prepare("SELECT tradable FROM items WHERE id = 'ap-trench-runners-hood'").get().tradable, null);
  r = await admin(db, "PUT", "/api/admin/items/ap-trench-runners-hood/info", { obtainedFrom: "made-up" });
  assert.equal(r.status, 400);
  r = await admin(db, "PUT", "/api/admin/items/ap-trench-runners-hood/info", { tradable: "yes" });
  assert.equal(r.status, 400);
  r = await admin(db, "PUT", "/api/admin/items/nope/info", { tradable: true });
  assert.equal(r.status, 404);
});

test("removing for good only works on an item that is already deleted", async () => {
  const sqlite = build();
  const db = d1(sqlite);
  let r = await admin(db, "POST", "/api/admin/items/ap-trench-runners-hood/purge", {});
  assert.equal(r.status, 400, "a live item cannot be removed in one step");
  assert.ok(sqlite.prepare("SELECT 1 FROM items WHERE id = 'ap-trench-runners-hood'").get());
  r = await admin(db, "DELETE", "/api/admin/items/ap-trench-runners-hood");
  assert.equal(r.status, 200);
  r = await admin(db, "POST", "/api/admin/items/ap-trench-runners-hood/purge", {});
  assert.equal(r.status, 200);
  assert.equal(sqlite.prepare("SELECT 1 FROM items WHERE id = 'ap-trench-runners-hood'").get(), undefined);
  assert.equal(sqlite.prepare("SELECT 1 FROM item_state WHERE item_id = 'ap-trench-runners-hood'").get(), undefined);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM gear_mods WHERE item_id = 'ap-trench-runners-hood'").get().n, 0);
});

test("the deleted list says where each item came from", async () => {
  const sqlite = build();
  sqlite.exec("UPDATE items SET deleted = 1, obtained_from = 'atomic' WHERE id = 'ap-trench-runners-hood'");
  const all = await loadAll(d1(sqlite), { withDeleted: true });
  const g = all.deleted.find((d) => d.id === "ap-trench-runners-hood");
  assert.equal(g.section, "apparel");
  assert.equal(g.source, "catalog");
  assert.equal(g.from, "atomic");
  assert.ok(g.version);
});

test("migration numbers do not repeat", () => {
  const nums = files.map((f) => f.slice(0, 4));
  assert.equal(new Set(nums).size, nums.length);
});

test("looted armor has its own section after looted apparel, and the scout masks moved into it", async () => {
  const sqlite = build();
  const secs = sqlite.prepare("SELECT id, title, kind, sort FROM sections ORDER BY sort").all().map((r) => ({ ...r }));
  assert.deepEqual(secs.map((s) => s.id), ["mods", "weapons", "armor", "underarmor", "apparel", "looted", "looted_armor", "serums", "plans", "resources", "ammo"]);
  assert.equal(new Set(secs.map((s) => s.sort)).size, secs.length, "every section has its own place");
  const la = secs.find((s) => s.id === "looted_armor");
  assert.equal(la.title, "LOOTED ARMOR");
  assert.equal(la.kind, "loot");
  assert.deepEqual(ids(sqlite, "SELECT id FROM items WHERE section_id = 'looted_armor' ORDER BY id"), ["la-forest-scout-armor-mask", "la-urban-scout-armor-mask"]);
  // Running it twice changes nothing more.
  const before = JSON.stringify(sqlite.prepare("SELECT id, sort FROM sections ORDER BY sort").all());
  sqlite.exec(fs.readFileSync(path.join(migDir, "0020_looted_armor_section.sql"), "utf8"));
  assert.equal(JSON.stringify(sqlite.prepare("SELECT id, sort FROM sections ORDER BY sort").all()), before);
  // The public list serves them as their own section.
  sqlite.prepare("INSERT INTO item_state (item_id, learned, offering) VALUES ('la-forest-scout-armor-mask', 1, 1) ON CONFLICT(item_id) DO UPDATE SET learned = 1, offering = 1").run();
  const snap = await buildSnapshot(d1(sqlite));
  assert.equal(snap.items.find((i) => i.id === "la-forest-scout-armor-mask").section, "looted_armor");
  assert.ok(snap.sections.some((s) => s.id === "looted_armor"));
});

test("the bomber jacket is tradable, offered, and shows its source to visitors", async () => {
  const sqlite = build();
  const row = sqlite.prepare("SELECT i.tradable, i.obtained_from AS src, s.offering, s.learned FROM items i JOIN item_state s ON s.item_id = i.id WHERE i.id = 'la-bomber-jacket'").get();
  assert.equal(row.tradable, 1);
  assert.equal(row.src, "quest");
  assert.equal(row.offering, 1);
  // Needs to be collected too before visitors see it, as with any looted item.
  sqlite.prepare("UPDATE item_state SET learned = 1 WHERE item_id = 'la-bomber-jacket'").run();
  const snap = await buildSnapshot(d1(sqlite));
  const it = snap.items.find((i) => i.id === "la-bomber-jacket");
  assert.ok(it, "visible to visitors");
  assert.equal(it.from, "quest");
});

test("four more looted apparel items are added once, tradable and ready to be ticked", () => {
  const sqlite = build();
  const rows = sqlite.prepare("SELECT i.name, i.section_id, i.tradable, i.deleted, s.learned FROM items i JOIN item_state s ON s.item_id = i.id WHERE i.id IN ('la-pollys-old-head','la-pompadour-wig','la-presidential-power-suit','la-prisoner-collar') ORDER BY i.name").all().map((r) => ({ ...r }));
  assert.deepEqual(rows.map((r) => r.name), ["Polly's Old Head", "Pompadour Wig", "Presidential \"Power\" Suit", "Prisoner Collar"]);
  assert.ok(rows.every((r) => r.section_id === "looted" && r.tradable === 1 && r.deleted === 0 && r.learned === 0));
  const cat = JSON.parse(fs.readFileSync(path.join(migDir, "..", "catalog", "looted.json"), "utf8"));
  assert.equal(cat.items.filter((i) => /^la-(pollys-old-head|pompadour-wig|presidential-power-suit|prisoner-collar)$/.test(i.id)).length, 4);
});
