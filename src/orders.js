// Requests and orders. A visitor sends a request without signing in and gets a private link to follow it.
// The owner answers (accept, decline, counter, complete) and talks to the visitor from the admin
// Orders tab. An accepted request is an order. Discord only receives short alerts for the owner; nothing is decided there.
// Visitors can ask their browser to notify them when the owner replies (see push.js).

import { HttpError, json, readJson, str, nowIso } from "./util.js";
import { getSite, getAlerts, storeIsOpen, pushEnabled } from "./settings.js";
import { vapidKeys, saveSubscription, dropSubscription, pingOrder } from "./push.js";
import { auditStatements } from "./db.js";
import { refuseInDemo } from "./demo.js";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ORDER_ID = /^[A-Z0-9]{6,10}$/;
const MAX_ITEMS = 30;
const PER_HOUR = 5;
const MESSAGES_PER_HOUR = 15;
const MAX_MESSAGES = 300;
const OPEN = ["new", "countered", "accepted"];

function randomId(len) {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}

function randomToken() {
  return [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function getSalt(db) {
  await db
    .prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('ip_salt', ?)")
    .bind(randomToken())
    .run();
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'ip_salt'").first();
  return row.value;
}

async function ipHash(request, db) {
  const ip = request.headers.get("cf-connecting-ip") || "local";
  return (await sha256((await getSalt(db)) + "|" + ip)).slice(0, 32);
}

function parseItems(text) {
  try {
    const v = JSON.parse(text || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** The catalog item an order line points at: plain id, id@type (legendary mod) or build:id:x. */
function baseItemId(id) {
  if (id.startsWith("build:")) return id.split(":")[1] || "";
  if (id.startsWith("gm:")) return id.slice(3).split("/")[0];
  return id.split("@")[0];
}

const LEVEL = /^(MAX|[1-9]\d?)$/;
const MAX_MODS_PER_ITEM = 12;

// A level is MAX or a whole number from 1 to 50. Nothing else is stored.
function cleanLevel(value) {
  if (value === undefined || value === null || value === "") return "";
  const v = String(value).trim().toUpperCase();
  if (!LEVEL.test(v) || (v !== "MAX" && Number(v) > 50)) throw new HttpError(400, "A level must be MAX or a number from 1 to 50.");
  return v;
}

function cleanMods(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_MODS_PER_ITEM) throw new HttpError(400, "A requested item has too many mods.");
  return value.map((m) => {
    if (!m || typeof m !== "object") throw new HttpError(400, "A chosen mod is invalid.");
    return {
      piece: str(m.piece, 40, { label: "Mod piece" }),
      slot: str(m.slot, 60, { required: true, label: "Mod slot" }),
      mod: str(m.mod, 100, { required: true, label: "Mod name" }),
    };
  });
}

async function checkItems(db, raw) {
  if (!Array.isArray(raw)) return [];
  if (raw.length > MAX_ITEMS) throw new HttpError(400, `Please keep a request to ${MAX_ITEMS} lines or fewer.`);
  const lines = raw.map((i) => {
    if (!i || typeof i.id !== "string" || i.id.length > 160) throw new HttpError(400, "A requested item is invalid.");
    const line = { id: i.id, name: str(i.name, 240, { required: true, label: "Item name" }), base: baseItemId(i.id), qty: i.qty };
    // Level and mods only belong on plain catalog items (not legendary mod lines or old build lines).
    if (!i.id.includes("@") && !i.id.startsWith("build:")) {
      line.level = cleanLevel(i.level);
      line.mods = cleanMods(i.mods);
    }
    return line;
  });
  const bases = [...new Set(lines.map((l) => l.base))];
  if (!bases.length) return [];
  const marks = bases.map(() => "?").join(",");
  const itemRows = await db
    .prepare(
      `SELECT i.id, i.name, i.variant_of, COALESCE(s.offering, 0) AS offering, COALESCE(s.qty_have, 0) AS qty_have, sec.kind AS kind
         FROM items i LEFT JOIN item_state s ON s.item_id = i.id
         LEFT JOIN sections sec ON sec.id = i.section_id
        WHERE i.deleted = 0 AND i.id IN (${marks})`
    )
    .bind(...bases)
    .all();
  // A unique that is a version of another weapon takes that weapon's mods.
  const modOwner = new Map(itemRows.results.map((r) => [r.id, r.variant_of || r.id]));
  const owners = [...new Set(modOwner.values())];
  // Only mods the owner has learned can be requested. A mod with a plan counts as learned when its plan is.
  const modRows = await db
    .prepare(
      `SELECT g.item_id, g.piece, g.slot, g.name FROM gear_mods g
         LEFT JOIN mod_state m ON m.mod_id = g.id
         LEFT JOIN items pi ON pi.id = g.plan_id AND pi.deleted = 0
         LEFT JOIN item_state ps ON ps.item_id = pi.id
        WHERE g.item_id IN (${owners.map(() => "?").join(",")})
          AND (CASE WHEN pi.id IS NOT NULL THEN COALESCE(ps.learned, 0) ELSE COALESCE(m.learned, 0) END) = 1`
    )
    .bind(...owners)
    .all();
  const known = new Map(itemRows.results.map((r) => [r.id, r]));
  const available = new Set();
  for (const r of modRows.results) {
    for (const [id, owner] of modOwner) if (owner === r.item_id) available.add(`${id}|${r.piece || ""}|${r.slot}|${r.name}`);
  }
  const out = [];
  for (const l of lines) {
    const r = known.get(l.base);
    if (!r) throw new HttpError(400, `"${l.name}" is not in the catalog.`);
    if (!r.offering) throw new HttpError(400, `"${r.name}" is not currently offered. Reload the page to see what is available.`);
    const line = { id: l.id, name: l.name };
    // Resources and ammo are asked for by the amount, up to what is in stock.
    if (r.kind === "stock") {
      const q = l.qty === undefined || l.qty === null || l.qty === "" ? 1 : Number(l.qty);
      if (!Number.isInteger(q) || q < 1) throw new HttpError(400, `The amount of ${r.name} must be a whole number of at least 1.`);
      if (q > r.qty_have) throw new HttpError(400, `Only ${r.qty_have.toLocaleString("en-US")} ${r.name} ${r.qty_have === 1 ? "is" : "are"} in stock. Lower the amount and try again.`);
      line.qty = q;
    }
    if (l.mods && l.mods.length) {
      const seen = new Set();
      for (const m of l.mods) {
        if (!available.has(`${l.base}|${m.piece}|${m.slot}|${m.mod}`)) {
          throw new HttpError(400, `"${m.mod}" is not an available mod for ${r.name}. Reload the page and choose again.`);
        }
        const slotKey = m.piece + "|" + m.slot;
        if (seen.has(slotKey)) throw new HttpError(400, `Only one mod can be chosen for each slot of ${r.name}.`);
        seen.add(slotKey);
      }
      line.mods = l.mods;
    }
    if (l.level && (l.level !== "MAX" || line.mods)) line.level = l.level;
    out.push(line);
  }
  return out;
}

function parseOffers(text) {
  return parseItems(text).filter((x) => x && typeof x.id === "string" && typeof x.name === "string");
}

// Offers come from the wanted board. The name comes from the database, never from the visitor,
// and only things that are still wanted can be offered.
async function checkOffers(db, site, raw) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new HttpError(400, "The offered items are invalid.");
  if (raw.length > 60) throw new HttpError(400, "Please offer 60 items or fewer in one request.");
  const ids = [...new Set(raw.map((o) => (o && typeof o.id === "string" && o.id.length <= 160 ? o.id : "")))].filter(Boolean);
  if (!ids.length) return [];
  if (site.wanted && site.wanted.enabled === false) throw new HttpError(400, "The wanted board is switched off right now.");
  const marks = ids.map(() => "?").join(",");
  const rows = (
    await db
      .prepare(
        `SELECT i.id, i.name, sec.kind AS kind FROM items i
           JOIN sections sec ON sec.id = i.section_id AND sec.enabled = 1
           JOIN item_state s ON s.item_id = i.id
          WHERE i.deleted = 0 AND s.qty_want > 0 AND (sec.kind = 'stock' OR (s.learned = 0 AND s.qty_have = 0)) AND i.id IN (${marks})`
      )
      .bind(...ids)
      .all()
  ).results;
  if (rows.length !== ids.length) throw new HttpError(400, "One of the offered items is no longer wanted. Reload the wanted board and try again.");
  const asked = new Map(raw.map((o) => [o && o.id, o && o.qty]));
  return rows.map((r) => {
    const line = { id: r.id, name: r.name };
    // Resources and ammo are offered by the amount.
    if (r.kind === "stock") {
      const q = asked.get(r.id) === undefined || asked.get(r.id) === null || asked.get(r.id) === "" ? 1 : Number(asked.get(r.id));
      if (!Number.isInteger(q) || q < 1 || q > 9999) throw new HttpError(400, `The amount of ${r.name} you offer must be a whole number from 1 to 9,999.`);
      line.qty = q;
    }
    return line;
  });
}

function cleanCaps(site, value) {
  if (value === undefined || value === null || value === "") return 0;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) throw new HttpError(400, "Caps must be a whole number.");
  if (n === 0) return 0;
  const trade = site.trade || {};
  if (trade.acceptingCaps === false) throw new HttpError(400, "Caps are not being accepted right now.");
  const limit = trade.capsLimit || 40000;
  if (n > limit) throw new HttpError(400, `Caps must be between 0 and ${limit.toLocaleString("en-US")}.`);
  return n;
}

/** One request line for Discord: the name, then its level and mods on an indented line. */
function itemLine(i) {
  const bits = [];
  if (i.level) bits.push("Level " + i.level);
  if (i.mods && i.mods.length) bits.push(i.mods.map((m) => (m.piece ? m.piece + " " : "") + m.slot + ": " + m.mod).join(", "));
  return "- " + i.name + (i.qty ? " x" + i.qty.toLocaleString("en-US") : "") + (bits.length ? "\n   " + bits.join(" | ") : "");
}

// ---------- Discord alerts (for the owner only) ----------

async function discordPost(url, payload) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  return { ok: res.ok, status: res.status, data };
}

/**
 * Posts a short alert. In thread mode (the webhook points at a forum channel) every order gets
 * its own forum post, and later alerts for that order go into the same post.
 * Never throws. Returns { ok, status, detail } so the admin test button can report back.
 */
export async function notify(env, origin, order, title, lines, color) {
  try {
    const cfg = await getAlerts(env.DB);
    if (!cfg.enabled) return { ok: false, status: 0, detail: "Discord alerts are switched off." };
    if (!cfg.url) return { ok: false, status: 0, detail: "No Discord webhook is set." };
    const body = {
      username: "Stockroom",
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: title.slice(0, 250),
          description: lines.join("\n").slice(0, 3500),
          url: origin + "/admin.html#orders",
          color: color || 0xffb000,
        },
      ],
    };
    let last = null;
    if (cfg.threads) {
      if (order.discord_thread && /^\d{5,25}$/.test(order.discord_thread)) {
        last = await discordPost(`${cfg.url}?thread_id=${order.discord_thread}`, body);
        if (last.ok) return { ok: true, status: last.status, detail: "Posted in the request's forum post." };
      }
      const name = `Request ${order.id} - ${order.ign || "visitor"}`.slice(0, 100);
      last = await discordPost(`${cfg.url}?wait=true`, { ...body, thread_name: name });
      if (last.ok) {
        const threadId = last.data && last.data.channel_id;
        if (threadId && /^\d{5,25}$/.test(String(threadId))) {
          await env.DB.prepare("UPDATE orders SET discord_thread = ? WHERE id = ?").bind(String(threadId), order.id).run();
        }
        return { ok: true, status: last.status, detail: "Created a forum post for this request." };
      }
      // Not a forum channel after all (or the post was removed). Fall back to a normal message.
    }
    last = await discordPost(cfg.url, body);
    return { ok: last.ok, status: last.status, detail: last.ok ? "Posted." : "Discord answered " + last.status + "." };
  } catch (e) {
    console.error("discord notify failed", e && e.message);
    return { ok: false, status: 0, detail: "Could not reach Discord." };
  }
}

function discordLine(d, ok) {
  if (!d) return "Discord: not given";
  const tail = ok ? " (fine to message)" : "";
  if (/^\d{17,20}$/.test(d)) return `Discord: https://discord.com/users/${d}${tail}`;
  return `Discord: ${d}${tail}`;
}

// ---------- views ----------

function messageView(m) {
  return { id: m.id, at: m.at, owner: !!m.from_owner, body: m.body };
}

function publicView(o, events, messages) {
  return {
    id: o.id,
    status: o.status,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    ign: o.ign || "",
    items: parseItems(o.items),
    wantsText: o.wants_text || "",
    offering: o.offering || "",
    offers: parseOffers(o.offers),
    caps: o.caps || 0,
    message: o.message || "",
    ownerNote: o.owner_note || "",
    counterText: o.counter_text || "",
    events: events.map((e) => ({ at: e.at, actor: e.actor, action: e.action, note: e.note || "" })),
    messages: (messages || []).map(messageView),
  };
}

async function loadOrder(db, id) {
  const o = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first();
  if (!o) throw new HttpError(404, "Request not found.");
  const [events, messages] = await db.batch([
    db.prepare("SELECT at, actor, action, note FROM order_events WHERE order_id = ? ORDER BY id").bind(id),
    db.prepare("SELECT id, at, from_owner, body FROM order_messages WHERE order_id = ? ORDER BY id").bind(id),
  ]);
  return { o, events: events.results, messages: messages.results };
}

function eventStmt(db, id, actor, action, note) {
  return db.prepare("INSERT INTO order_events (order_id, at, actor, action, note) VALUES (?, ?, ?, ?, ?)").bind(id, nowIso(), actor, action, note || null);
}

async function checkToken(o, token) {
  if ((await sha256(String(token || ""))) !== o.token_hash) throw new HttpError(404, "Request not found.");
}

// ---------- public ----------

async function createOrder(request, env, ctx, origin) {
  const body = await readJson(request, 40000);
  if (typeof body.website === "string" && body.website.trim()) return json({ ok: true, id: "XXXXXXXX", token: "x" }); // honeypot
  const db = env.DB;
  const site = await getSite(db);
  if (!storeIsOpen(site)) {
    throw new HttpError(403, (site.store && site.store.closedText) || "The store is closed right now. Please check back later.");
  }
  const hash = await ipHash(request, db);

  const blocked = await db.prepare("SELECT 1 AS x FROM blocks WHERE ip_hash = ?").bind(hash).first();
  if (blocked) throw new HttpError(403, "This request could not be sent.");
  const since = new Date(Date.now() - 3600 * 1000).toISOString();
  const recent = await db.prepare("SELECT COUNT(*) AS c FROM orders WHERE ip_hash = ? AND created_at > ?").bind(hash, since).first();
  if (recent.c >= PER_HOUR) throw new HttpError(429, "That is a lot of requests in a short time. Please wait a while before sending another.");

  const ign = str(body.ign, 60, { required: true, label: "Your in-game name" });
  const discord = str(body.discord, 60, { label: "Discord" });
  const discordOk = discord && body.discordOk === true ? 1 : 0;
  const wantsText = str(body.wantsText, 1500, { label: "What you are looking for" });
  const offering = str(body.offering, 1500, { label: "What you are offering" });
  const message = str(body.message, 1500, { label: "Message" });
  const items = await checkItems(db, body.items);
  const offers = await checkOffers(db, site, body.offers);
  const caps = cleanCaps(site, body.caps);
  if (!items.length && !wantsText && !offers.length) throw new HttpError(400, "Add at least one item, say what you are looking for, or offer something from the wanted board.");

  const id = randomId(8);
  const token = randomToken();
  const now = nowIso();
  await db.batch([
    db
      .prepare(
        `INSERT INTO orders (id, token_hash, created_at, updated_at, status, ign, discord, discord_ok, items, wants_text, offering, message, ip_hash, offers, caps)
         VALUES (?, ?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(id, await sha256(token), now, now, ign, discord || null, discordOk, JSON.stringify(items), wantsText || null, offering || null, message || null, hash, offers.length ? JSON.stringify(offers) : null, caps || null),
    eventStmt(db, id, "visitor", "sent", null),
  ]);

  const lines = [`**${ign}** sent a request.`, discordLine(discord, discordOk), ""];
  items.slice(0, 15).forEach((i) => lines.push(itemLine(i)));
  if (items.length > 15) lines.push(`...and ${items.length - 15} more`);
  if (wantsText && !items.length) lines.push(wantsText.slice(0, 300));
  if (offers.length) {
    lines.push("", "Offering from the wanted board:");
    offers.slice(0, 15).forEach((o) => lines.push("- " + o.name + (o.qty ? " x" + o.qty.toLocaleString("en-US") : "")));
    if (offers.length > 15) lines.push(`...and ${offers.length - 15} more`);
  }
  if (caps) lines.push("", "Caps: " + caps.toLocaleString("en-US"));
  if (offering) lines.push("", "Offering: " + offering.slice(0, 200));
  lines.push("", "Open the request on the site to accept, decline, counter or reply.");
  ctx.waitUntil(notify(env, origin, { id, ign, discord_thread: null }, `New request ${id}`, lines));
  return json({ ok: true, id, token });
}

async function getOrderPublic(request, env, id, url) {
  const { o, events, messages } = await loadOrder(env.DB, id);
  await checkToken(o, url.searchParams.get("t"));
  const site = await getSite(env.DB);
  const push = pushEnabled(site);
  const contact = site.contact || {};
  const view = publicView(o, events, messages);
  view.store = { open: storeIsOpen(site) };
  view.contact = {
    discordName: site.discord || "",
    discordLink: contact.discordLink || "",
    note: contact.note || "",
  };
  view.push = push ? { enabled: true, key: (await vapidKeys(env.DB)).pub } : { enabled: false };
  return json(view);
}

async function respondPublic(request, env, ctx, origin, id) {
  const body = await readJson(request, 5000);
  const { o } = await loadOrder(env.DB, id);
  await checkToken(o, body.t);
  const action = String(body.action || "");
  const note = str(body.note, 500, { label: "Note" });
  const db = env.DB;
  let status, label;
  if (action === "accept_counter" && o.status === "countered") { status = "accepted"; label = "accepted your counter offer"; }
  else if (action === "decline_counter" && o.status === "countered") { status = "denied"; label = "declined your counter offer"; }
  else if (action === "cancel" && OPEN.includes(o.status)) { status = "cancelled"; label = "cancelled the request"; }
  else throw new HttpError(400, "That is not possible for this request right now.");

  await db.batch([
    db.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").bind(status, nowIso(), id),
    eventStmt(db, id, "visitor", action, note),
  ]);
  ctx.waitUntil(notify(env, origin, o, `Request ${id} updated`, [`**${o.ign || "The requester"}** ${label}.`, note ? "Note: " + note : ""].filter(Boolean), 0x5fe08a));
  return json({ ok: true, status });
}

async function postMessagePublic(request, env, ctx, origin, id) {
  const body = await readJson(request, 5000);
  const { o } = await loadOrder(env.DB, id);
  await checkToken(o, body.t);
  const text = str(body.body, 1000, { required: true, label: "Message" });
  const db = env.DB;
  if (o.ip_hash && (await db.prepare("SELECT 1 AS x FROM blocks WHERE ip_hash = ?").bind(o.ip_hash).first())) {
    throw new HttpError(403, "This message could not be sent.");
  }
  const since = new Date(Date.now() - 3600 * 1000).toISOString();
  const recent = await db.prepare("SELECT COUNT(*) AS c FROM order_messages WHERE order_id = ? AND from_owner = 0 AND at > ?").bind(id, since).first();
  if (recent.c >= MESSAGES_PER_HOUR) throw new HttpError(429, "That is a lot of messages in a short time. Please wait a while.");
  const total = await db.prepare("SELECT COUNT(*) AS c FROM order_messages WHERE order_id = ?").bind(id).first();
  if (total.c >= MAX_MESSAGES) throw new HttpError(400, "This conversation is full. Please start a new request.");

  await db.batch([
    db.prepare("INSERT INTO order_messages (order_id, at, from_owner, body) VALUES (?, ?, 0, ?)").bind(id, nowIso(), text),
    db.prepare("UPDATE orders SET updated_at = ? WHERE id = ?").bind(nowIso(), id),
  ]);
  ctx.waitUntil(notify(env, origin, o, `Message on request ${id}`, [`**${o.ign || "The requester"}** wrote:`, text.slice(0, 600)], 0x6aa9ff));
  return json({ ok: true });
}

async function pushPublic(request, env, id) {
  const body = await readJson(request, 3000);
  const { o } = await loadOrder(env.DB, id);
  await checkToken(o, body.t);
  if (!pushEnabled(await getSite(env.DB))) throw new HttpError(400, "Browser notifications are turned off on this site.");
  if (body.on === false) await dropSubscription(env.DB, id, body.endpoint);
  else await saveSubscription(env.DB, id, body.endpoint);
  return json({ ok: true });
}

// ---------- admin ----------

export async function listOrders(env) {
  const rows = (await env.DB.prepare("SELECT * FROM orders ORDER BY created_at DESC LIMIT 200").all()).results;
  let events = [];
  let messages = [];
  if (rows.length) {
    const marks = rows.map(() => "?").join(",");
    const ids = rows.map((r) => r.id);
    const [e, m] = await env.DB.batch([
      env.DB.prepare(`SELECT order_id, at, actor, action, note FROM order_events WHERE order_id IN (${marks}) ORDER BY id`).bind(...ids),
      env.DB.prepare(`SELECT order_id, id, at, from_owner, body FROM order_messages WHERE order_id IN (${marks}) ORDER BY id`).bind(...ids),
    ]);
    events = e.results;
    messages = m.results;
  }
  const group = (list) => {
    const map = new Map();
    for (const x of list) (map.get(x.order_id) || map.set(x.order_id, []).get(x.order_id)).push(x);
    return map;
  };
  const byEvents = group(events);
  const byMessages = group(messages);
  const completed = (await env.DB.prepare("SELECT COUNT(*) AS c FROM orders WHERE status = 'completed'").first()).c;
  const blocks = (await env.DB.prepare("SELECT ip_hash, reason, created_at FROM blocks ORDER BY created_at DESC LIMIT 100").all()).results;
  return json({
    completed,
    blocks,
    orders: rows.map((o) => {
      const view = publicView(o, byEvents.get(o.id) || [], byMessages.get(o.id) || []);
      const last = view.messages[view.messages.length - 1];
      return {
        ...view,
        discord: o.discord || "",
        discordOk: !!o.discord_ok,
        discordLink: /^\d{17,20}$/.test(o.discord || "") ? "https://discord.com/users/" + o.discord : "",
        awaitingReply: !!last && !last.owner,
        ipHash: o.ip_hash,
      };
    }),
  });
}

export async function actOnOrder(request, env, ctx, origin, actor, id) {
  const body = await readJson(request, 5000);
  const { o } = await loadOrder(env.DB, id);
  const action = String(body.action || "");
  const note = str(body.note, 600, { label: "Note" });
  const db = env.DB;
  const now = nowIso();
  const rules = {
    accept: { from: ["new", "countered"], status: "accepted" },
    deny: { from: ["new", "countered", "accepted"], status: "denied" },
    counter: { from: ["new", "countered"], status: "countered", needNote: true },
    complete: { from: ["accepted"], status: "completed" },
    reopen: { from: ["denied", "cancelled", "completed"], status: "new" },
  };
  const rule = rules[action];
  if (!rule) throw new HttpError(400, "Unknown action.");
  if (!rule.from.includes(o.status)) throw new HttpError(400, `This request is ${o.status}, so it cannot be ${{ accept: "accepted", deny: "declined", counter: "countered", complete: "completed", reopen: "reopened" }[action]}.`);
  if (rule.needNote && !note) throw new HttpError(400, "Write your counter offer first.");

  const stmts = [];
  if (action === "counter") stmts.push(db.prepare("UPDATE orders SET status = ?, counter_text = ?, updated_at = ? WHERE id = ?").bind(rule.status, note, now, id));
  else stmts.push(db.prepare("UPDATE orders SET status = ?, owner_note = ?, updated_at = ? WHERE id = ?").bind(rule.status, note || o.owner_note || null, now, id));
  stmts.push(eventStmt(db, id, "owner", action, note));
  await db.batch(stmts);
  ctx.waitUntil(pingOrder(env, origin, id));
  return json({ ok: true, status: rule.status });
}

export async function ownerMessage(request, env, ctx, origin, actor, id) {
  const body = await readJson(request, 5000);
  const { o } = await loadOrder(env.DB, id);
  const text = str(body.body, 1000, { required: true, label: "Message" });
  const total = await env.DB.prepare("SELECT COUNT(*) AS c FROM order_messages WHERE order_id = ?").bind(id).first();
  if (total.c >= MAX_MESSAGES) throw new HttpError(400, "This conversation is full.");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO order_messages (order_id, at, from_owner, body) VALUES (?, ?, 1, ?)").bind(id, nowIso(), text),
    env.DB.prepare("UPDATE orders SET updated_at = ? WHERE id = ?").bind(nowIso(), id),
  ]);
  ctx.waitUntil(pingOrder(env, origin, o.id));
  return json({ ok: true });
}

// Removes an order and everything attached to it. The visitor is not told. Their private link simply
// stops working. Used for spam and for deals that fell through somewhere else.
export async function deleteOrder(env, actor, id) {
  await loadOrder(env.DB, id);
  const db = env.DB;
  await db.batch([
    db.prepare("DELETE FROM push_subs WHERE order_id = ?").bind(id),
    db.prepare("DELETE FROM order_messages WHERE order_id = ?").bind(id),
    db.prepare("DELETE FROM order_events WHERE order_id = ?").bind(id),
    db.prepare("DELETE FROM orders WHERE id = ?").bind(id),
    ...auditStatements(db, actor, "order.delete", `order ${id} deleted`),
  ]);
  return json({ ok: true });
}

export async function blockOrderSender(env, actor, id) {
  const { o } = await loadOrder(env.DB, id);
  if (!o.ip_hash) throw new HttpError(400, "No address on record for this request.");
  await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO blocks (ip_hash, reason, created_at) VALUES (?, ?, ?)").bind(o.ip_hash, `order ${id}`, nowIso()),
    eventStmt(env.DB, id, "owner", "blocked", null),
  ]);
  return json({ ok: true });
}

export async function unblock(env, hash) {
  if (!/^[a-f0-9]{32}$/.test(hash)) throw new HttpError(400, "Bad block id.");
  await env.DB.prepare("DELETE FROM blocks WHERE ip_hash = ?").bind(hash).run();
  return json({ ok: true });
}

/** Sends a sample alert so the owner can check the Discord setup from the admin. */
export async function testAlert(env, origin) {
  const result = await notify(
    env,
    origin,
    { id: "TEST", ign: "test", discord_thread: null },
    "Test alert",
    ["This is a test from your Stockroom admin.", "If you can read this, new requests will reach you here."],
    0x5fe08a
  );
  return json(result);
}

// ---------- router (public part) ----------

export async function publicOrderRoute(request, env, ctx, url) {
  const path = url.pathname;
  const method = request.method;
  refuseInDemo(env, method);
  if (method !== "GET") {
    // same-origin only, like the admin
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin) throw new HttpError(403, "Cross-site request blocked.");
    if (request.headers.get("x-requested-with") !== "vault-stockroom") throw new HttpError(403, "Missing request header.");
  }
  if (method === "POST" && path === "/api/orders") return createOrder(request, env, ctx, url.origin);
  const m = path.match(/^\/api\/orders\/([A-Z0-9]{6,10})(\/respond|\/messages|\/push)?$/);
  if (m && ORDER_ID.test(m[1])) {
    if (method === "GET" && !m[2]) return getOrderPublic(request, env, m[1], url);
    if (method === "POST" && m[2] === "/respond") return respondPublic(request, env, ctx, url.origin, m[1]);
    if (method === "POST" && m[2] === "/messages") return postMessagePublic(request, env, ctx, url.origin, m[1]);
    if (method === "POST" && m[2] === "/push") return pushPublic(request, env, m[1]);
  }
  throw new HttpError(404, "Not found.");
}
