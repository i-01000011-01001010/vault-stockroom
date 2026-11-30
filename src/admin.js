// Admin API. Every route here requires a verified Cloudflare Access token, and every
// write also passes a same-origin check. Writes go through mutate(), which records an
// audit entry and refreshes the public snapshot.

import { requireAdmin, requireSameOrigin } from "./auth.js";
import { HttpError, json, readJson, str, flag, count, nowIso } from "./util.js";
import { loadAll, markSnapshotStale, auditStatements } from "./db.js";
import { isDemo, refuseInDemo } from "./demo.js";
import { listOrders, actOnOrder, ownerMessage, blockOrderSender, deleteOrder, unblock, testAlert } from "./orders.js";
import { getSite, getAlerts, WEBHOOK } from "./settings.js";
import { vapidKeys } from "./push.js";
import { cleanCurrencies, cleanPrice, currenciesOf, legacyPrice } from "./prices.js";

const APPLIES = ["weapon", "armor", "powerArmor"];
const WEAPON_CATEGORIES = ["blunt", "fist", "power-tools", "sharp", "energy", "heavy", "launchers", "machine-guns", "pipe", "survival"];
const ITEM_ID = /^[A-Za-z0-9_-]{1,64}$/;

// Visitors get the change on their next page load: the snapshot is marked out of date and rebuilt once,
// by the first request that needs it. The short-lived copies kept at the edge are dropped here.
async function refreshPublic(env, origin) {
  await markSnapshotStale(env.DB);
  const cache = caches.default;
  await Promise.all(["/api/catalog", "/api/site"].map((p) => cache.delete(new Request(new URL(p, origin)))));
}

async function mutate(env, origin, actor, action, detail, statements) {
  await env.DB.batch([...statements, ...auditStatements(env.DB, actor, action, detail)]);
  await refreshPublic(env, origin);
}

async function runChunked(db, statements, size = 90) {
  for (let i = 0; i < statements.length; i += size) {
    await db.batch(statements.slice(i, i + size));
  }
}

// ---------- validation ----------

const DISCORD_HOSTS = ["discord.com", "www.discord.com", "discordapp.com", "discord.gg"];

function cleanLink(value, label) {
  const v = str(value, 200, { label });
  if (!v) return "";
  let u;
  try {
    u = new URL(v);
  } catch {
    throw new HttpError(400, `${label} must be a full web address, like https://discord.com/users/123...`);
  }
  if (u.protocol !== "https:" || !DISCORD_HOSTS.includes(u.hostname)) {
    throw new HttpError(400, `${label} must be a https://discord.com or https://discord.gg address.`);
  }
  return u.href;
}

// A save may carry only some parts of the site settings. Anything left out keeps its current value,
// so a page that does not know about a newer setting can never wipe it.
function cleanSite(input, existing = {}) {
  if (!input || typeof input !== "object") throw new HttpError(400, "Site settings are missing.");
  const text = (k, max, label) => (input[k] === undefined ? existing[k] || "" : str(input[k], max, { label }));
  const out = {
    campName: text("campName", 80, "Camp name"),
    inGameName: text("inGameName", 40, "In-game name"),
    discord: text("discord", 40, "Discord"),
    server: text("server", 40, "Platform"),
    tagline: text("tagline", 800, "Tagline"),
    note: text("note", 300, "Note"),
    modsNote: text("modsNote", 400, "Mods note"),
    lootNote: text("lootNote", 400, "Looted apparel note"),
    wantNote: text("wantNote", 400, "Wanted board note"),
    planNote: text("planNote", 400, "Plans for trade note"),
  };

  {
    const trade = input.trade && typeof input.trade === "object" ? input.trade : existing.trade || {};
    const prevLimit = (existing.trade && existing.trade.capsLimit) || 40000;
    let capsLimit = trade.capsLimit === undefined ? prevLimit : Math.floor(Number(trade.capsLimit));
    if (!Number.isFinite(capsLimit) || capsLimit < 1 || capsLimit > 1000000) throw new HttpError(400, "The caps limit must be a number from 1 to 1,000,000.");
    out.trade = { acceptingCaps: trade.acceptingCaps !== false, capsLimit, note: str(trade.note, 300, { label: "Trade note" }) };
  }
  {
    const notice = input.notice && typeof input.notice === "object" ? input.notice : existing.notice || {};
    out.notice = {
      enabled: notice.enabled !== false,
      title: str(notice.title, 60, { label: "Notice title" }),
      text: str(notice.text, 300, { label: "Notice text" }),
    };
  }

  // The look guests see until they pick their own. Must match a theme the pages know.
  const THEME_IDS = ["auto", "daybreak", "gunmetal", "amber-phosphor", "green-phosphor"];
  if (input.defaultTheme === undefined) out.defaultTheme = THEME_IDS.includes(existing.defaultTheme) ? existing.defaultTheme : "auto";
  else if (THEME_IDS.includes(input.defaultTheme)) out.defaultTheme = input.defaultTheme;
  else throw new HttpError(400, "Pick one of the listed themes.");

  out.currencies = cleanCurrencies(input.currencies, existing);

  if (input.wanted && typeof input.wanted === "object") out.wanted = { enabled: input.wanted.enabled !== false };
  else if (existing.wanted) out.wanted = existing.wanted;

  if (input.store && typeof input.store === "object") {
    // Only the STORE button on the admin decides open or closed. Saving the sign wording never changes it.
    out.store = {
      open: existing.store ? existing.store.open !== false : input.store.open !== false,
      closedTitle: str(input.store.closedTitle, 60, { label: "Closed sign title" }),
      closedText: str(input.store.closedText, 300, { label: "Closed sign message" }),
      closedLinkText: str(input.store.closedLinkText, 120, { label: "Closed sign link text" }),
    };
  } else if (existing.store) out.store = existing.store;

  if (input.contact && typeof input.contact === "object") {
    out.contact = {
      discordLink: cleanLink(input.contact.discordLink, "Discord profile link"),
      note: str(input.contact.note, 400, { label: "Contact note" }),
    };
  } else if (existing.contact) out.contact = existing.contact;

  if (input.notify && typeof input.notify === "object") {
    out.notify = {
      push: input.notify.push !== false,
      title: str(input.notify.title, 60, { label: "Notification title" }),
      text: str(input.notify.text, 120, { label: "Notification text" }),
    };
  } else if (existing.notify) out.notify = existing.notify;
  return out;
}

function cleanItemFields(body, sectionId) {
  const name = str(body.name, 80, { required: true, label: "Name" });
  const material = str(body.material, 120, { label: "Material" });
  const out = { name, material: material || null, tier: null, applies_to: null, effects: null, categories: null };

  if (sectionId === "mods") {
    const tier = Number(body.tier);
    if (![1, 2, 3, 4].includes(tier)) throw new HttpError(400, "Choose a star tier from 1 to 4.");
    const applies = Array.isArray(body.appliesTo) ? body.appliesTo.filter((a) => APPLIES.includes(a)) : [];
    if (!applies.length) throw new HttpError(400, "Choose at least one of weapon, armor, or power armor.");
    out.tier = tier;
    out.applies_to = JSON.stringify([...new Set(applies)]);
    const effect = str(body.effect, 200, { label: "Effect" });
    if (effect) out.effects = JSON.stringify(Object.fromEntries(applies.map((a) => [a, effect])));
  }
  if (sectionId === "weapons") {
    const cats = Array.isArray(body.categories) ? body.categories.filter((c) => WEAPON_CATEGORIES.includes(c)) : [];
    if (!cats.length) throw new HttpError(400, "Choose at least one weapon category.");
    out.categories = JSON.stringify([...new Set(cats)]);
  }
  return out;
}

function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  return "custom-" + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------- handlers ----------

async function getData(env) {
  return json(await loadAll(env.DB, { withDeleted: true }));
}

async function saveState(request, env, actor, origin) {
  const body = await readJson(request);
  const changes = Array.isArray(body.changes) ? body.changes : [];
  if (!changes.length) throw new HttpError(400, "Nothing to save.");
  if (changes.length > 600) throw new HttpError(400, "Too many changes in one save.");

  const now = nowIso();
  const currencies = currenciesOf(await getSite(env.DB));
  const stmts = changes.map((c) => {
    if (!c || typeof c.id !== "string" || !ITEM_ID.test(c.id)) throw new HttpError(400, "Bad item id.");
    const price = cleanPrice({ mode: c.priceMode, lines: c.priceLines, per: c.pricePer }, currencies);
    return env.DB
      .prepare(
        `INSERT INTO item_state (item_id, learned, offering, qty_have, qty_want, price_json, price_note, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(item_id) DO UPDATE SET learned = excluded.learned, offering = excluded.offering,
           qty_have = excluded.qty_have, qty_want = excluded.qty_want, price_json = excluded.price_json,
           price_note = excluded.price_note, updated_at = excluded.updated_at`
      )
      .bind(
        c.id, flag(c.learned), flag(c.offering), count(c.qtyHave ?? 0), count(c.qtyWant ?? 0),
        price ? JSON.stringify(price) : null, str(c.priceNote, 200, { label: "Price note" }) || null, now
      );
  });

  try {
    await mutate(env, origin, actor, "state.save", `${changes.length} item(s) updated`, stmts);
  } catch (err) {
    if (/FOREIGN KEY|constraint/i.test(String(err && err.message))) throw new HttpError(400, "One of the items does not exist.");
    throw err;
  }
  return json({ ok: true, saved: changes.length });
}

const MOD_ID = /^[A-Za-z0-9/_-]{1,200}$/;

async function saveModState(request, env, actor, origin) {
  const body = await readJson(request, 400000);
  const ids = Array.isArray(body.ids) ? body.ids : [];
  if (!ids.length) throw new HttpError(400, "Nothing to save.");
  if (ids.length > 4000) throw new HttpError(400, "Too many mods in one save.");
  for (const id of ids) if (typeof id !== "string" || !MOD_ID.test(id)) throw new HttpError(400, "Bad mod id.");
  const learned = flag(body.learned);
  const now = nowIso();
  const stmts = [];
  for (let i = 0; i < ids.length; i += 90) {
    const part = ids.slice(i, i + 90);
    stmts.push(
      env.DB
        .prepare(
          `INSERT INTO mod_state (mod_id, learned, updated_at)
           SELECT id, ?, ? FROM gear_mods WHERE id IN (${part.map(() => "?").join(",")})
           ON CONFLICT(mod_id) DO UPDATE SET learned = excluded.learned, updated_at = excluded.updated_at`
        )
        .bind(learned, now, ...part)
    );
  }
  await runChunked(env.DB, stmts, 30);
  await mutate(env, origin, actor, "mods.state", `${ids.length} mod(s) ${learned ? "learned" : "cleared"}`, []);
  return json({ ok: true, saved: ids.length });
}

async function setSection(request, env, actor, origin) {
  const body = await readJson(request, 2000);
  const id = str(body.id, 32, { required: true, label: "Section" });
  const row = await env.DB.prepare("SELECT id FROM sections WHERE id = ?").bind(id).first();
  if (!row) throw new HttpError(404, "Unknown section.");
  const enabled = flag(body.enabled);
  await mutate(env, origin, actor, "section.toggle", `${id} ${enabled ? "shown" : "hidden"}`, [
    env.DB.prepare("UPDATE sections SET enabled = ? WHERE id = ?").bind(enabled, id),
  ]);
  return json({ ok: true });
}

async function saveSite(request, env, actor, origin) {
  const body = await readJson(request, 20000);
  const site = cleanSite(body.site, await getSite(env.DB));
  await mutate(env, origin, actor, "site.save", "site settings updated", [
    env.DB
      .prepare("INSERT INTO settings (key, value) VALUES ('site', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .bind(JSON.stringify(site)),
  ]);
  return json({ ok: true, site });
}

async function setStore(request, env, actor, origin) {
  const body = await readJson(request, 2000);
  const site = await getSite(env.DB);
  const open = body.open !== false;
  site.store = { ...(site.store || { closedTitle: "", closedText: "", closedLinkText: "" }), open };
  await mutate(env, origin, actor, "store.toggle", open ? "store opened" : "store closed", [
    env.DB
      .prepare("INSERT INTO settings (key, value) VALUES ('site', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .bind(JSON.stringify(site)),
  ]);
  return json({ ok: true, open });
}

async function getAlertSettings(env) {
  const a = await getAlerts(env.DB);
  const keys = await vapidKeys(env.DB);
  return json({ enabled: a.enabled, threads: a.threads, webhookSet: !!a.url, pushReady: !!keys.pub });
}

async function saveAlertSettings(request, env, actor) {
  const body = await readJson(request, 2000);
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'alerts'").first();
  let cur = {};
  try { cur = JSON.parse((row && row.value) || "{}") || {}; } catch { cur = {}; }
  const next = { enabled: body.enabled === true, threads: body.threads === true, webhook: cur.webhook || "" };
  if (body.clearWebhook === true) next.webhook = "";
  const hook = typeof body.webhook === "string" ? body.webhook.trim() : "";
  if (hook) {
    if (!WEBHOOK.test(hook)) throw new HttpError(400, "That does not look like a Discord webhook address. It should start with https://discord.com/api/webhooks/");
    next.webhook = hook;
  }
  await env.DB.batch([
    env.DB
      .prepare("INSERT INTO settings (key, value) VALUES ('alerts', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .bind(JSON.stringify(next)),
    ...auditStatements(env.DB, actor, "alerts.save", `alerts ${next.enabled ? "on" : "off"}, ${next.threads ? "forum posts" : "plain messages"}${hook ? ", webhook changed" : ""}${body.clearWebhook ? ", webhook removed" : ""}`),
  ]);
  return getAlertSettings(env);
}

async function createItem(request, env, actor, origin) {
  const body = await readJson(request, 5000);
  const sectionId = str(body.section, 32, { required: true, label: "Section" });
  const sec = await env.DB.prepare("SELECT id FROM sections WHERE id = ?").bind(sectionId).first();
  if (!sec) throw new HttpError(404, "Unknown section.");
  const f = cleanItemFields(body, sectionId);
  const id = randomId();
  await mutate(env, origin, actor, "item.create", `${f.name} (${sectionId})`, [
    env.DB
      .prepare(
        `INSERT INTO items (id, section_id, source, name, tier, material, applies_to, effects, categories)
         VALUES (?, ?, 'custom', ?, ?, ?, ?, ?, ?)`
      )
      .bind(id, sectionId, f.name, f.tier, f.material, f.applies_to, f.effects, f.categories),
    env.DB.prepare("INSERT INTO item_state (item_id, updated_at) VALUES (?, ?)").bind(id, nowIso()),
  ]);
  return json({ ok: true, id });
}

async function updateItem(request, env, actor, origin, id) {
  const row = await env.DB.prepare("SELECT id, section_id, source FROM items WHERE id = ?").bind(id).first();
  if (!row) throw new HttpError(404, "Unknown item.");
  if (row.source !== "custom") throw new HttpError(403, "Only custom items can be edited. Catalog items change through catalog updates.");
  const body = await readJson(request, 5000);
  const f = cleanItemFields(body, row.section_id);
  await mutate(env, origin, actor, "item.update", `${f.name} (${id})`, [
    env.DB
      .prepare("UPDATE items SET name = ?, tier = ?, material = ?, applies_to = ?, effects = ?, categories = ? WHERE id = ?")
      .bind(f.name, f.tier, f.material, f.applies_to, f.effects, f.categories, id),
  ]);
  return json({ ok: true });
}

// Anything can be deleted. Your own items are removed outright. Items that came with the catalog are kept as a
// hidden row instead, because a catalog update would otherwise add them straight back. Hidden items can be
// restored from the list at the bottom of the Stock tab. Plans and craftables that pointed at the item stop
// using it, and past requests keep their own copy of the name, so nothing else is affected.
async function deleteItem(env, actor, origin, id) {
  const row = await env.DB.prepare("SELECT name, source FROM items WHERE id = ?").bind(id).first();
  if (!row) throw new HttpError(404, "Unknown item.");
  const unlink = [
    env.DB.prepare("UPDATE items SET plan_id = NULL WHERE plan_id = ?").bind(id),
    env.DB.prepare("UPDATE items SET variant_of = NULL WHERE variant_of = ?").bind(id),
    env.DB.prepare("UPDATE gear_mods SET plan_id = NULL WHERE plan_id = ?").bind(id),
  ];
  if (row.source === "custom") {
    await mutate(env, origin, actor, "item.delete", `${row.name} (${id})`, [
      ...unlink,
      env.DB.prepare("DELETE FROM item_state WHERE item_id = ?").bind(id),
      env.DB.prepare("DELETE FROM items WHERE id = ?").bind(id),
    ]);
  } else {
    await mutate(env, origin, actor, "item.delete", `${row.name} (${id})`, [
      env.DB.prepare("UPDATE items SET deleted = 1 WHERE id = ?").bind(id),
      // Wanted and offered flags are cleared so nothing lingers on the public pages. Learned status is kept for a restore.
      env.DB.prepare("UPDATE item_state SET offering = 0, qty_want = 0 WHERE item_id = ?").bind(id),
    ]);
  }
  return json({ ok: true });
}

async function restoreItem(env, actor, origin, id) {
  const row = await env.DB.prepare("SELECT name, deleted FROM items WHERE id = ?").bind(id).first();
  if (!row || !row.deleted) throw new HttpError(404, "That item is not deleted.");
  await mutate(env, origin, actor, "item.restore", `${row.name} (${id})`, [env.DB.prepare("UPDATE items SET deleted = 0 WHERE id = ?").bind(id)]);
  return json({ ok: true });
}

// Where an item comes from. The labels live in the pages; the worker only needs to know which codes are valid.
const FROM_CODES = new Set(["loot", "vendor", "event", "quest", "scoreboard", "atomic", "first", "other"]);

// Whether the finished item can be traded, and where it comes from. Works on any item, catalog or custom,
// and never touches what a catalog update ships, so these choices survive updates.
async function setInfo(request, env, actor, origin, id) {
  const row = await env.DB.prepare("SELECT name FROM items WHERE id = ? AND deleted = 0").bind(id).first();
  if (!row) throw new HttpError(404, "Unknown item.");
  const body = await readJson(request, 1000);
  const sets = [];
  const vals = [];
  if ("tradable" in body) {
    if (body.tradable !== null && typeof body.tradable !== "boolean") throw new HttpError(400, "Tradable must be yes, no or not checked.");
    sets.push("tradable = ?");
    vals.push(body.tradable === null ? null : body.tradable ? 1 : 0);
  }
  if ("obtainedFrom" in body) {
    const v = body.obtainedFrom;
    if (v !== null && v !== "" && !FROM_CODES.has(v)) throw new HttpError(400, "Unknown source.");
    sets.push("obtained_from = ?");
    vals.push(v || null);
  }
  if ("obtainedNote" in body) {
    const n = typeof body.obtainedNote === "string" ? body.obtainedNote.trim().slice(0, 120) : "";
    sets.push("obtained_note = ?");
    vals.push(n || null);
  }
  if (!sets.length) throw new HttpError(400, "Nothing to change.");
  await mutate(env, origin, actor, "item.info", `${row.name} (${id})`, [
    env.DB.prepare(`UPDATE items SET ${sets.join(", ")} WHERE id = ?`).bind(...vals, id),
  ]);
  return json({ ok: true });
}

// Removes an item that is already hidden, for good. Nothing else is affected: plans and craftables that
// pointed at it stop using it, and past requests keep their own copy of the name. A later catalog update
// could bring it back only if that update ships it again.
async function purgeItem(env, actor, origin, id) {
  const row = await env.DB.prepare("SELECT name, deleted FROM items WHERE id = ?").bind(id).first();
  if (!row) throw new HttpError(404, "Unknown item.");
  if (!row.deleted) throw new HttpError(400, "Delete the item first, then remove it for good from the deleted list.");
  await mutate(env, origin, actor, "item.purge", `${row.name} (${id})`, [
    env.DB.prepare("UPDATE items SET plan_id = NULL WHERE plan_id = ?").bind(id),
    env.DB.prepare("UPDATE items SET variant_of = NULL WHERE variant_of = ?").bind(id),
    env.DB.prepare("UPDATE gear_mods SET plan_id = NULL WHERE plan_id = ?").bind(id),
    env.DB.prepare("DELETE FROM mod_state WHERE mod_id IN (SELECT id FROM gear_mods WHERE item_id = ?)").bind(id),
    env.DB.prepare("DELETE FROM gear_mods WHERE item_id = ?").bind(id),
    env.DB.prepare("DELETE FROM item_state WHERE item_id = ?").bind(id),
    env.DB.prepare("DELETE FROM items WHERE id = ? AND deleted = 1").bind(id),
  ]);
  return json({ ok: true });
}

// Ties a craftable to the plan that teaches it, and a unique weapon to the weapon it is a version of.
async function setLinks(request, env, actor, origin, id) {
  const row = await env.DB.prepare("SELECT name FROM items WHERE id = ? AND deleted = 0").bind(id).first();
  if (!row) throw new HttpError(404, "Unknown item.");
  const body = await readJson(request, 1000);
  const stmts = [];
  if ("planId" in body) {
    if (body.planId === null || body.planId === "") stmts.push(env.DB.prepare("UPDATE items SET plan_id = NULL WHERE id = ?").bind(id));
    else {
      const p = await env.DB.prepare("SELECT id FROM items WHERE id = ? AND section_id IN (SELECT id FROM sections WHERE kind = 'plan') AND deleted = 0").bind(String(body.planId)).first();
      if (!p) throw new HttpError(400, "That plan does not exist.");
      stmts.push(env.DB.prepare("UPDATE items SET plan_id = ? WHERE id = ?").bind(p.id, id));
    }
  }
  if ("variantOf" in body) {
    if (body.variantOf === null || body.variantOf === "") stmts.push(env.DB.prepare("UPDATE items SET variant_of = NULL WHERE id = ?").bind(id));
    else {
      if (body.variantOf === id) throw new HttpError(400, "An item cannot be a version of itself.");
      const b = await env.DB.prepare("SELECT id FROM items WHERE id = ? AND deleted = 0").bind(String(body.variantOf)).first();
      if (!b) throw new HttpError(400, "That weapon does not exist.");
      stmts.push(env.DB.prepare("UPDATE items SET variant_of = ? WHERE id = ?").bind(b.id, id));
    }
  }
  if (!stmts.length) throw new HttpError(400, "Nothing to change.");
  await mutate(env, origin, actor, "item.links", `${row.name} (${id})`, stmts);
  return json({ ok: true });
}

async function exportAll(env) {
  const all = await loadAll(env.DB);
  const data = {
    format: "vault-stockroom-export",
    version: 1,
    exportedAt: nowIso(),
    catalogVersion: all.catalogVersion,
    site: all.site,
    sections: all.sections.map((s) => ({ id: s.id, enabled: s.enabled })),
    modsLearned: Object.values(all.gearMods).flatMap((groups) => groups.flatMap((g) => g.mods.filter((m) => m.k).map((m) => m.id))),
    links: all.items.filter((i) => i.planId || i.variantOf).map((i) => ({ id: i.id, planId: i.planId || null, variantOf: i.variantOf || null })),
    info: all.items
      .filter((i) => i.tradable !== undefined || i.from || i.fromNote)
      .map((i) => ({ id: i.id, tradable: i.tradable ?? null, from: i.from || null, note: i.fromNote || null })),
    state: all.items
      .filter((i) => i.learned || i.offering || i.qtyHave || i.qtyWant || i.priceLines.length || i.priceNote)
      .map((i) => ({
        id: i.id, learned: i.learned, offering: i.offering, qtyHave: i.qtyHave, qtyWant: i.qtyWant,
        priceMode: i.priceMode, priceLines: i.priceLines, pricePer: i.pricePer, priceNote: i.priceNote,
      })),
    custom: all.items
      .filter((i) => i.source === "custom")
      .map((i) => ({
        id: i.id,
        section: i.section,
        name: i.name,
        tier: i.tier ?? null,
        material: i.material || null,
        appliesTo: i.appliesTo || null,
        effects: i.effects || null,
        categories: i.categories || null,
      })),
  };
  const day = nowIso().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="vault-stockroom-export-${day}.json"`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

async function importAll(request, env, actor, origin) {
  const body = await readJson(request, 1_500_000);
  if (!body || body.format !== "vault-stockroom-export" || body.version !== 1) {
    throw new HttpError(400, "This is not a Vault Stockroom export file.");
  }
  const site = cleanSite(body.site, {});
  const currencies = currenciesOf(site);
  const sectionRows = (await env.DB.prepare("SELECT id FROM sections").all()).results;
  const sectionIds = new Set(sectionRows.map((r) => r.id));
  const itemRows = (await env.DB.prepare("SELECT id FROM items").all()).results;
  const knownItems = new Set(itemRows.map((r) => r.id));
  const now = nowIso();
  const stmts = [];

  stmts.push(
    env.DB
      .prepare("INSERT INTO settings (key, value) VALUES ('site', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .bind(JSON.stringify(site))
  );

  for (const s of Array.isArray(body.sections) ? body.sections : []) {
    if (s && sectionIds.has(s.id)) stmts.push(env.DB.prepare("UPDATE sections SET enabled = ? WHERE id = ?").bind(flag(s.enabled), s.id));
  }

  // Custom items first so their state rows have something to point at.
  let customCount = 0;
  for (const c of Array.isArray(body.custom) ? body.custom : []) {
    if (!c || typeof c.id !== "string" || !c.id.startsWith("custom-") || !ITEM_ID.test(c.id)) continue;
    if (!sectionIds.has(c.section)) continue;
    const f = cleanItemFields({ ...c, effect: c.effects ? Object.values(c.effects)[0] : "" }, c.section);
    stmts.push(
      env.DB
        .prepare(
          `INSERT INTO items (id, section_id, source, name, tier, material, applies_to, effects, categories)
           VALUES (?, ?, 'custom', ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET name = excluded.name, tier = excluded.tier, material = excluded.material,
             applies_to = excluded.applies_to, effects = excluded.effects, categories = excluded.categories`
        )
        .bind(c.id, c.section, f.name, f.tier, f.material, f.applies_to, f.effects, f.categories)
    );
    knownItems.add(c.id);
    customCount++;
  }

  let stateCount = 0;
  let skipped = 0;
  for (const s of Array.isArray(body.state) ? body.state : []) {
    if (!s || typeof s.id !== "string" || !knownItems.has(s.id)) {
      skipped++;
      continue;
    }
    // Exports from before currencies existed carry separate caps and bobblehead amounts.
    const price = cleanPrice(Array.isArray(s.priceLines) ? { mode: s.priceMode, lines: s.priceLines, per: s.pricePer } : legacyPrice(s.priceCaps, s.priceBobbles), currencies);
    stmts.push(
      env.DB
        .prepare(
          `INSERT INTO item_state (item_id, learned, offering, qty_have, qty_want, price_json, price_note, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(item_id) DO UPDATE SET learned = excluded.learned, offering = excluded.offering,
             qty_have = excluded.qty_have, qty_want = excluded.qty_want, price_json = excluded.price_json,
             price_note = excluded.price_note, updated_at = excluded.updated_at`
        )
        .bind(
          s.id, flag(s.learned), flag(s.offering), count(s.qtyHave ?? 0), count(s.qtyWant ?? 0),
          price ? JSON.stringify(price) : null, str(s.priceNote, 200) || null, now
        )
    );
    stateCount++;
  }

  // Whether items are tradable and where they come from, only for items that exist.
  for (const f of Array.isArray(body.info) ? body.info : []) {
    if (!f || typeof f.id !== "string" || !knownItems.has(f.id)) continue;
    stmts.push(
      env.DB
        .prepare("UPDATE items SET tradable = ?, obtained_from = ?, obtained_note = ? WHERE id = ?")
        .bind(
          f.tradable === true ? 1 : f.tradable === false ? 0 : null,
          FROM_CODES.has(f.from) ? f.from : null,
          typeof f.note === "string" && f.note.trim() ? f.note.trim().slice(0, 120) : null,
          f.id
        )
    );
  }

  // Links between craftables, plans and variants, only to items that exist.
  for (const l of Array.isArray(body.links) ? body.links : []) {
    if (!l || typeof l.id !== "string" || !knownItems.has(l.id)) continue;
    stmts.push(
      env.DB
        .prepare(
          `UPDATE items SET plan_id = (SELECT id FROM items WHERE id = ?1 AND section_id IN (SELECT id FROM sections WHERE kind = 'plan')),
                            variant_of = (SELECT id FROM items WHERE id = ?2 AND id <> ?3)
           WHERE id = ?3`
        )
        .bind(typeof l.planId === "string" ? l.planId : null, typeof l.variantOf === "string" ? l.variantOf : null, l.id)
    );
  }

  let modCount = 0;
  const wantedMods = (Array.isArray(body.modsLearned) ? body.modsLearned : []).filter((id) => typeof id === "string" && MOD_ID.test(id));
  if (wantedMods.length) {
    for (let i = 0; i < wantedMods.length; i += 90) {
      const part = wantedMods.slice(i, i + 90);
      stmts.push(
        env.DB
          .prepare(
            `INSERT INTO mod_state (mod_id, learned, updated_at)
             SELECT id, 1, ? FROM gear_mods WHERE id IN (${part.map(() => "?").join(",")})
             ON CONFLICT(mod_id) DO UPDATE SET learned = 1, updated_at = excluded.updated_at`
          )
          .bind(now, ...part)
      );
    }
    modCount = wantedMods.length;
  }

  await runChunked(env.DB, stmts);
  await env.DB.batch(auditStatements(env.DB, actor, "import", `${stateCount} state rows, ${customCount} custom items, ${modCount} mods, ${skipped} skipped`));
  await refreshPublic(env, origin);
  return json({ ok: true, state: stateCount, custom: customCount, skipped });
}

async function getAudit(env) {
  const rows = (await env.DB.prepare("SELECT at, actor, action, detail FROM audit_log ORDER BY id DESC LIMIT 100").all()).results;
  return json({ entries: rows });
}

// ---------- router ----------

export async function adminRoute(request, env, url, ctx) {
  const admin = await requireAdmin(request, env);
  const origin = url.origin;
  const method = request.method;
  const path = url.pathname;
  refuseInDemo(env, method);
  if (method !== "GET") requireSameOrigin(request);

  if (method === "GET" && path === "/api/admin/whoami") return json({ email: admin.email, ...(isDemo(env) ? { demo: true } : {}) });
  if (method === "GET" && path === "/api/admin/data") return getData(env);
  if (method === "GET" && path === "/api/admin/export") return exportAll(env);
  if (method === "GET" && path === "/api/admin/audit") return getAudit(env);
  if (method === "GET" && path === "/api/admin/orders") return listOrders(env);
  if (method === "GET" && path === "/api/admin/alerts") return getAlertSettings(env);
  if (method === "PUT" && path === "/api/admin/alerts") return saveAlertSettings(request, env, admin.email);
  if (method === "POST" && path === "/api/admin/alerts/test") return testAlert(env, origin);
  if (method === "POST" && path === "/api/admin/store") return setStore(request, env, admin.email, origin);

  if (method === "POST" && path === "/api/admin/state") return saveState(request, env, admin.email, origin);
  if (method === "POST" && path === "/api/admin/mods/state") return saveModState(request, env, admin.email, origin);
  if (method === "POST" && path === "/api/admin/sections") return setSection(request, env, admin.email, origin);
  if (method === "PUT" && path === "/api/admin/site") return saveSite(request, env, admin.email, origin);
  if (method === "POST" && path === "/api/admin/items") return createItem(request, env, admin.email, origin);
  if (method === "POST" && path === "/api/admin/import") return importAll(request, env, admin.email, origin);

  const om = path.match(/^\/api\/admin\/orders\/([A-Z0-9]{6,10})(\/block|\/messages)?$/);
  if (om && method === "POST" && !om[2]) return actOnOrder(request, env, ctx, origin, admin.email, om[1]);
  if (om && method === "POST" && om[2] === "/messages") return ownerMessage(request, env, ctx, origin, admin.email, om[1]);
  if (om && method === "DELETE" && !om[2]) return deleteOrder(env, admin.email, om[1]);
  if (om && method === "POST" && om[2] === "/block") return blockOrderSender(env, admin.email, om[1]);
  const bm = path.match(/^\/api\/admin\/blocks\/([a-f0-9]{32})$/);
  if (bm && method === "DELETE") return unblock(env, bm[1]);

  const m = path.match(/^\/api\/admin\/items\/([A-Za-z0-9_-]{1,64})$/);
  if (m && method === "PUT") return updateItem(request, env, admin.email, origin, m[1]);
  if (m && method === "DELETE") return deleteItem(env, admin.email, origin, m[1]);
  const lm = path.match(/^\/api\/admin\/items\/([A-Za-z0-9_-]{1,64})\/(links|restore|info|purge)$/);
  if (lm && method === "PUT" && lm[2] === "links") return setLinks(request, env, admin.email, origin, lm[1]);
  if (lm && method === "PUT" && lm[2] === "info") return setInfo(request, env, admin.email, origin, lm[1]);
  if (lm && method === "POST" && lm[2] === "purge") return purgeItem(env, admin.email, origin, lm[1]);
  if (lm && method === "POST" && lm[2] === "restore") return restoreItem(env, admin.email, origin, lm[1]);

  throw new HttpError(404, "Not found.");
}
