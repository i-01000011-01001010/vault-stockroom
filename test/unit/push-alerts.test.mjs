// Tests for the browser notification signing and the Discord alert routing.
import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { vapidKeys, vapidToken, checkEndpoint, b64url } from "../../src/push.js";
import { notify } from "../../src/orders.js";

// A tiny stand-in for a D1 database: prepare(sql).bind(...).first()/run()
function fakeDb(settings = {}) {
  const log = [];
  return {
    log,
    prepare(sql) {
      let args = [];
      const stmt = {
        bind: (...a) => { args = a; return stmt; },
        first: async () => {
          const m = sql.match(/key = '(\w+)'/);
          if (m && settings[m[1]] !== undefined) return { value: settings[m[1]] };
          return null;
        },
        run: async () => {
          log.push({ sql, args });
          const m = sql.match(/INSERT OR IGNORE INTO settings \(key, value\) VALUES \('(\w+)'/);
          if (m && settings[m[1]] === undefined) settings[m[1]] = args[0];
          return {};
        },
      };
      return stmt;
    },
  };
}

test("VAPID token verifies with the public key", async () => {
  const db = fakeDb();
  const keys = await vapidKeys(db);
  assert.equal((await vapidKeys(db)).pub, keys.pub, "keys are created once and reused");
  const jwt = await vapidToken(keys, "https://fcm.googleapis.com", "https://example.com");
  const [h, c, s] = jwt.split(".");
  const pub = Buffer.from(keys.pub.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  assert.equal(pub.length, 65);
  const key = await webcrypto.subtle.importKey("raw", pub, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  const sig = Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  assert.equal(sig.length, 64);
  assert.ok(await webcrypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sig, new TextEncoder().encode(h + "." + c)));
  const claims = JSON.parse(Buffer.from(c, "base64url").toString());
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  assert.ok(claims.exp > Date.now() / 1000 && claims.exp < Date.now() / 1000 + 24 * 3600);
});

test("only real browser push services are accepted", () => {
  assert.ok(checkEndpoint("https://fcm.googleapis.com/fcm/send/abc"));
  assert.ok(checkEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc"));
  assert.ok(checkEndpoint("https://web.push.apple.com/abc"));
  assert.ok(checkEndpoint("https://wns2-par02p.notify.windows.com/w/?token=abc"));
  for (const bad of ["http://fcm.googleapis.com/x", "https://evil.example.com/x", "https://fcm.googleapis.com.evil.com/x", "not a url", ""]) {
    assert.throws(() => checkEndpoint(bad), /not/i, bad);
  }
});

const HOOK = "https://discord.com/api/webhooks/123456789012345678/abc-DEF_123";

async function withFetch(replies, fn) {
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    const r = replies.shift() || { status: 204 };
    return new Response(r.json ? JSON.stringify(r.json) : null, { status: r.status });
  };
  try { await fn(calls); } finally { globalThis.fetch = real; }
}

test("plain mode posts one message to the webhook", async () => {
  const db = fakeDb({ alerts: JSON.stringify({ enabled: true, threads: false, webhook: HOOK }) });
  await withFetch([{ status: 204 }], async (calls) => {
    const r = await notify({ DB: db }, "https://x.test", { id: "AAAA1111", ign: "Bob" }, "New request", ["hello"]);
    assert.equal(r.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, HOOK);
    assert.deepEqual(calls[0].body.allowed_mentions, { parse: [] });
    assert.equal(calls[0].body.thread_name, undefined);
  });
});

test("forum mode opens one post per order, then reuses it", async () => {
  const db = fakeDb({ alerts: JSON.stringify({ enabled: true, threads: true, webhook: HOOK }) });
  await withFetch([{ status: 200, json: { channel_id: "998877665544332211" } }], async (calls) => {
    const order = { id: "AAAA1111", ign: "Bob", discord_thread: null };
    const r = await notify({ DB: db }, "https://x.test", order, "New request", ["hello"]);
    assert.equal(r.ok, true);
    assert.equal(calls[0].url, HOOK + "?wait=true");
    assert.match(calls[0].body.thread_name, /AAAA1111/);
    const saved = db.log.find((l) => /UPDATE orders SET discord_thread/.test(l.sql));
    assert.deepEqual(saved.args, ["998877665544332211", "AAAA1111"]);
  });
  await withFetch([{ status: 204 }], async (calls) => {
    const order = { id: "AAAA1111", ign: "Bob", discord_thread: "998877665544332211" };
    const r = await notify({ DB: db }, "https://x.test", order, "Update", ["more"]);
    assert.equal(r.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, HOOK + "?thread_id=998877665544332211");
    assert.equal(calls[0].body.thread_name, undefined);
  });
});

test("forum mode falls back to a plain message when the channel is not a forum", async () => {
  const db = fakeDb({ alerts: JSON.stringify({ enabled: true, threads: true, webhook: HOOK }) });
  await withFetch([{ status: 400, json: { message: "no" } }, { status: 204 }], async (calls) => {
    const r = await notify({ DB: db }, "https://x.test", { id: "AAAA1111", ign: "Bob", discord_thread: null }, "New request", ["hi"]);
    assert.equal(r.ok, true);
    assert.equal(calls.length, 2);
    assert.equal(calls[1].url, HOOK);
  });
});

test("alerts are off by default, can be switched off, and ignore any Cloudflare variable", async () => {
  const off = fakeDb({ alerts: JSON.stringify({ enabled: false, webhook: HOOK }) });
  await withFetch([], async (calls) => {
    const r = await notify({ DB: off }, "https://x.test", { id: "A", ign: "B" }, "t", ["l"]);
    assert.equal(r.ok, false);
    assert.equal(calls.length, 0);
  });
  const unset = fakeDb({ alerts: JSON.stringify({ webhook: HOOK }) });
  await withFetch([], async (calls) => {
    const r = await notify({ DB: unset }, "https://x.test", { id: "A", ign: "B" }, "t", ["l"]);
    assert.equal(r.ok, false);
    assert.equal(calls.length, 0);
  });
  const none = fakeDb({});
  await withFetch([], async (calls) => {
    const r = await notify({ DB: none, DISCORD_WEBHOOK_URL: HOOK }, "https://x.test", { id: "A", ign: "B" }, "t", ["l"]);
    assert.equal(r.ok, false);
    assert.equal(calls.length, 0);
  });
});
