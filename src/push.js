// Browser notifications (Web Push) with no account and no third party service.
//
// The Worker signs a short VAPID token and pings the visitor's browser push address.
// The ping carries no content; the browser's service worker (public/sw.js) shows a
// generic "update on your request" notice. Keys are created on first use and kept in
// the settings table. The private key never leaves the database.

import { HttpError, nowIso } from "./util.js";

// Only real browser push services are ever contacted, so a visitor cannot make the
// Worker call an arbitrary address.
const PUSH_HOST = /^(fcm\.googleapis\.com|[\w-]+\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com|web\.push\.apple\.com|[\w.-]+\.push\.apple\.com)$/;
const MAX_SUBS_PER_ORDER = 5;

export function b64url(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function checkEndpoint(value) {
  let u;
  try {
    u = new URL(String(value || ""));
  } catch {
    throw new HttpError(400, "That notification address is not valid.");
  }
  if (u.protocol !== "https:" || !PUSH_HOST.test(u.hostname) || u.href.length > 1000) {
    throw new HttpError(400, "This browser's notification service is not supported.");
  }
  return u.href;
}

/** The VAPID key pair, created the first time it is needed. */
export async function vapidKeys(db) {
  const read = async () => {
    const row = await db.prepare("SELECT value FROM settings WHERE key = 'vapid'").first();
    if (!row) return null;
    try {
      const v = JSON.parse(row.value);
      return v && v.pub && v.jwk ? v : null;
    } catch {
      return null;
    }
  };
  const have = await read();
  if (have) return have;
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
  const pub = b64url(new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey)));
  await db
    .prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('vapid', ?)")
    .bind(JSON.stringify({ pub, jwk }))
    .run();
  return (await read()) || { pub, jwk };
}

export async function vapidToken(keys, audience, subject) {
  const enc = (o) => b64url(new TextEncoder().encode(JSON.stringify(o)));
  const head = enc({ typ: "JWT", alg: "ES256" });
  const claims = enc({ aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject });
  const key = await crypto.subtle.importKey("jwk", keys.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(head + "." + claims));
  return head + "." + claims + "." + b64url(new Uint8Array(sig));
}

export async function saveSubscription(db, orderId, endpoint) {
  const url = checkEndpoint(endpoint);
  const c = await db.prepare("SELECT COUNT(*) AS c FROM push_subs WHERE order_id = ? AND endpoint != ?").bind(orderId, url).first();
  if (c.c >= MAX_SUBS_PER_ORDER) throw new HttpError(400, "Too many devices are already subscribed to this request.");
  await db
    .prepare("INSERT INTO push_subs (endpoint, order_id, created_at) VALUES (?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET order_id = excluded.order_id")
    .bind(url, orderId, nowIso())
    .run();
}

export async function dropSubscription(db, orderId, endpoint) {
  await db.prepare("DELETE FROM push_subs WHERE order_id = ? AND endpoint = ?").bind(orderId, String(endpoint || "")).run();
}

/** Ping every browser subscribed to this order. Never throws. */
export async function pingOrder(env, origin, orderId) {
  try {
    const subs = (await env.DB.prepare("SELECT endpoint FROM push_subs WHERE order_id = ?").bind(orderId).all()).results;
    if (!subs.length) return;
    const keys = await vapidKeys(env.DB);
    for (const s of subs) {
      try {
        const u = new URL(s.endpoint);
        if (!PUSH_HOST.test(u.hostname)) continue;
        const jwt = await vapidToken(keys, u.origin, origin);
        const res = await fetch(s.endpoint, {
          method: "POST",
          headers: { TTL: "86400", Urgency: "normal", Authorization: `vapid t=${jwt}, k=${keys.pub}` },
        });
        if (res.status === 404 || res.status === 410) {
          await env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(s.endpoint).run();
        } else if (!res.ok) {
          console.error("push failed", res.status);
        }
      } catch (e) {
        console.error("push error", e && e.message);
      }
    }
  } catch (e) {
    console.error("push error", e && e.message);
  }
}
