// Demo mode. A demo is a second deployment of the same code, with made-up sample data, that anyone can click
// around in. It is switched on with the variable DEMO_MODE=1 and changes nothing else about the code.
//
//   - The demo uses NO database. Every answer comes from fixed sample data bundled with the Worker
//     (src/demo-data.generated.js, built by scripts/gen-demo-data.mjs), so visiting it costs no D1 reads, writes
//     or queries. Run `npm run demo:build` after changing the catalog, migrations or seed/demo.sql.
//   - Every save, delete, import, request and message is refused before any routing happens.
//   - The admin opens without a login, because it is read-only and holds only sample data.
//   - It turns itself off if Cloudflare Access is configured, so a real site can never open its admin
//     by accident, even if the variable is set by mistake.

import { HttpError } from "./util.js";

export const DEMO_MESSAGE = "This is a read-only demo. Nothing you do here is saved or sent.";

export function isDemo(env) {
  const on = String((env && env.DEMO_MODE) || "").trim() === "1";
  const access = String((env && env.ACCESS_AUD) || "").trim() || String((env && env.ACCESS_TEAM_DOMAIN) || "").trim();
  return on && !access;
}

/** Throws for any request that would change something while the demo is on. */
export function refuseInDemo(env, method) {
  if (isDemo(env) && method !== "GET" && method !== "HEAD") throw new HttpError(403, DEMO_MESSAGE);
}

/** Every GET the demo answers from the bundle. The generator builds each one by running the real handler, and a
 *  test checks this list against the real routers, so a new GET route cannot be forgotten. */
export const DEMO_PUBLIC_GETS = ["/api/site", "/api/catalog"];
export const DEMO_ADMIN_GETS = ["/api/admin/whoami", "/api/admin/data", "/api/admin/export", "/api/admin/audit", "/api/admin/orders", "/api/admin/alerts"];

/** A database that refuses everything. In demo mode it replaces the real binding, so even a code path nobody
 *  planned for cannot read or write anything. */
export function refusingDb() {
  const refuse = () => { throw new HttpError(403, DEMO_MESSAGE); };
  return { prepare: refuse, batch: refuse, exec: refuse, dump: refuse };
}

let bundle = null;
const load = () => bundle || (bundle = import("./demo-data.generated.js").then((m) => m.default));

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "x-content-type-options": "nosniff" };
const refusal = (status, error) => new Response(JSON.stringify({ error }), { status, headers: { ...JSON_HEADERS, "cache-control": "no-store" } });

/** The whole demo. Returns a Response, or null for a request the real router should see (static files and
 *  unknown API routes, which then meet refusingDb). */
export async function demoFetch(request, env, url) {
  const method = request.method;
  if (method !== "GET" && method !== "HEAD") return refusal(403, DEMO_MESSAGE);
  const path = url.pathname;
  if (!path.startsWith("/api/")) return null;

  // Sample requests have private links nobody has, so a visitor can never open one.
  if (path.startsWith("/api/orders/") || path === "/api/orders") return refusal(404, "Not found.");

  const data = await load();
  const entry = data.responses[path];
  if (!entry) return null;
  const versioned = path === "/api/catalog" && /^\d{1,6}-\d{10,16}$/.test(url.searchParams.get("v") || "");
  const cache = path === "/api/catalog" ? (versioned ? "public, max-age=3600, s-maxage=3600" : "public, max-age=60, s-maxage=60") : "public, max-age=60";
  return new Response(method === "HEAD" ? null : entry.body, { headers: { ...JSON_HEADERS, ...entry.headers, "cache-control": cache } });
}
