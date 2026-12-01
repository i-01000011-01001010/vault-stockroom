import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDemo, refuseInDemo, refusingDb, DEMO_PUBLIC_GETS, DEMO_ADMIN_GETS, DEMO_MESSAGE } from "../../src/demo.js";
import { requireAdmin } from "../../src/auth.js";
import worker from "../../src/index.js";
import { adminRoute } from "../../src/admin.js";
import { buildDemoData, OUTPUT } from "../../scripts/lib/demo-build.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

test("demo mode is only on when asked for and no login is configured", () => {
  assert.equal(isDemo({}), false);
  assert.equal(isDemo({ DEMO_MODE: "0" }), false);
  assert.equal(isDemo({ DEMO_MODE: "1" }), true);
  assert.equal(isDemo({ DEMO_MODE: "1", ACCESS_AUD: "x", ACCESS_TEAM_DOMAIN: "t.example" }), false);
});

test("demo refuses writes and allows reads", () => {
  const env = { DEMO_MODE: "1" };
  assert.doesNotThrow(() => refuseInDemo(env, "GET"));
  assert.doesNotThrow(() => refuseInDemo(env, "HEAD"));
  for (const m of ["POST", "PUT", "PATCH", "DELETE"]) {
    assert.throws(() => refuseInDemo(env, m), (e) => e.status === 403 && /read-only demo/.test(e.message));
  }
  assert.doesNotThrow(() => refuseInDemo({}, "POST"));
});

test("demo opens the admin without a login, a real site does not", async () => {
  const demo = await requireAdmin(new Request("https://x.test/admin/api/data"), { DEMO_MODE: "1" });
  assert.equal(demo.email, "demo@example.test");
  await assert.rejects(() => Promise.resolve(requireAdmin(new Request("https://x.test/admin/api/data"), {})));
});

// ---------- The demo uses no database ----------

// A database that throws on ANY use, even looking at a property, and remembers that it was touched.
function untouchableDb() {
  const touched = [];
  const db = new Proxy({}, { get(_, prop) { touched.push(String(prop)); throw new Error("The demo touched the database: " + String(prop)); } });
  return { db, touched };
}

function demoEnv(db) {
  const assets = { calls: 0, async fetch() { assets.calls++; return new Response("<html>static page</html>", { headers: { "content-type": "text/html" } }); } };
  return { env: { DEMO_MODE: "1", DB: db, ASSETS: assets }, assets };
}

const ctx = { waitUntil() {}, passThroughOnException() {} };
const call = (env, method, p, init = {}) => worker.fetch(new Request("https://demo.test" + p, { method, ...init }), env, ctx);

const STATIC_PAGES = ["/", "/index.html", "/admin.html", "/wanted.html", "/request.html", "/order.html", "/style.css", "/catalog.js"];

test("the demo never touches the database, on any public page or admin view", async () => {
  const { db, touched } = untouchableDb();
  const { env, assets } = demoEnv(db);
  // Nothing may be sent out either: no alerts, no push, no analytics.
  const realFetch = globalThis.fetch;
  let outbound = 0;
  globalThis.fetch = async () => { outbound++; throw new Error("The demo made an outside request"); };
  try {
    for (const p of [...DEMO_PUBLIC_GETS, ...DEMO_ADMIN_GETS]) {
      const res = await call(env, "GET", p);
      assert.equal(res.status, 200, p);
      JSON.parse(await res.text());
    }
    const site = await (await call(env, "GET", "/api/site")).json();
    assert.equal(site.demo, true);
    assert.match(site.v, /^\d{1,6}-\d{10,16}$/);
    const versioned = await call(env, "GET", "/api/catalog?v=" + site.v);
    assert.equal(versioned.status, 200);
    assert.match(versioned.headers.get("cache-control"), /max-age=3600/);
    const catalog = await versioned.json();
    assert.ok(catalog.items.length > 100 && catalog.sections.length > 3);
    assert.equal((await call(env, "HEAD", "/api/site")).status, 200);
    for (const p of STATIC_PAGES) assert.equal((await call(env, "GET", p)).status, 200, p);
    // Sample requests have private links, so a visitor lookup is simply not found.
    assert.equal((await call(env, "GET", "/api/orders/DEMO0001?t=x")).status, 404);
    assert.equal((await call(env, "GET", "/api/nothing")).status, 404);
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.ok(assets.calls >= STATIC_PAGES.length);
  assert.deepEqual(touched, []);
  assert.equal(outbound, 0);
});

test("the demo refuses every write before routing, and never uses the database or sends anything", async () => {
  const { db, touched } = untouchableDb();
  const { env, assets } = demoEnv(db);
  const paths = ["/api/orders", "/api/orders/ABCDEF/messages", "/api/orders/ABCDEF/respond", "/api/orders/ABCDEF/push",
    "/api/admin/state", "/api/admin/mods/state", "/api/admin/sections", "/api/admin/site", "/api/admin/items", "/api/admin/items/x",
    "/api/admin/items/x/purge", "/api/admin/import", "/api/admin/alerts", "/api/admin/alerts/test", "/api/admin/store",
    "/api/admin/orders/ABCDEF", "/api/admin/orders/ABCDEF/messages", "/api/admin/orders/ABCDEF/block", "/api/admin/blocks/" + "a".repeat(32),
    "/api/nothing", "/admin.html"];
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    for (const p of paths) {
      const res = await call(env, method, p, { body: "{}", headers: { "x-requested-with": "vault-stockroom" } });
      assert.equal(res.status, 403, method + " " + p);
      assert.match((await res.json()).error, /read-only demo/);
    }
  }
  assert.equal(assets.calls, 0);
  assert.deepEqual(touched, []);
});

test("a route that is not in the demo bundle meets a database that refuses, not the real one", async () => {
  const db = refusingDb();
  for (const call of [() => db.prepare("SELECT 1"), () => db.batch([]), () => db.exec("SELECT 1")]) {
    assert.throws(call, (e) => e.status === 403 && e.message === DEMO_MESSAGE);
  }
  // Pretend a future admin GET reached the real handlers: it reads env.DB, which refuses.
  const url = new URL("https://demo.test/api/admin/orders");
  const err = await adminRoute(new Request(url), { DEMO_MODE: "1", DB: db }, url, ctx).catch((e) => e);
  assert.equal(err.status, 403);
});

// ---------- The bundle cannot drift ----------

test("every GET route in the real routers has a demo answer", () => {
  const admin = read("src/admin.js");
  const adminGets = [...admin.matchAll(/method === "GET" && path === "(\/api\/admin\/[^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(adminGets, [...DEMO_ADMIN_GETS].sort(), "An admin GET route was added or removed. Update DEMO_ADMIN_GETS in src/demo.js, then run npm run demo:build.");
  assert.equal((admin.match(/method === "GET"/g) || []).length, DEMO_ADMIN_GETS.length, "An admin GET route with a pattern address was added. Give the demo an answer for it.");

  const index = read("src/index.js");
  const publicGets = [...index.matchAll(/url\.pathname === "(\/api\/[^"]+)" && request\.method === "GET"/g)].map((m) => m[1]).sort();
  assert.deepEqual(publicGets, [...DEMO_PUBLIC_GETS].sort(), "A public GET route was added or removed. Update DEMO_PUBLIC_GETS in src/demo.js, then run npm run demo:build.");

  // The only public GET under /api/orders is the visitor's own request page, which the demo answers with not found.
  assert.equal((read("src/orders.js").match(/method === "GET"/g) || []).length, 1, "A public orders GET route was added. Decide what the demo shows for it.");
});

test("the bundled demo data is up to date with the migrations, the catalog and seed/demo.sql", async () => {
  const fresh = await buildDemoData();
  // Git on Windows may turn line endings into CRLF on checkout, which is not a real difference.
  assert.equal(fresh, fs.readFileSync(OUTPUT, "utf8").replace(/\r\n/g, "\n"), "src/demo-data.generated.js is out of date. Run: npm run demo:build");
});

test("building the demo data twice gives identical output", async () => {
  assert.equal(await buildDemoData(), await buildDemoData());
});
