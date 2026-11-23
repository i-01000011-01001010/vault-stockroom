// Vault Stockroom Worker entry point.
//   GET  /api/site        public, always fresh: the site settings and the catalog version
//   GET  /api/catalog     public, served from a cached one-row snapshot (ask with ?v= from /api/site)
//   *    /api/admin/*     admin only (Cloudflare Access), see admin.js
//   else                  static files from ./public

import { HttpError, json } from "./util.js";
import { getSnapshotText, snapshotVersion } from "./db.js";
import { getSite } from "./settings.js";
import { adminRoute } from "./admin.js";
import { publicOrderRoute } from "./orders.js";
import { isDemo } from "./demo.js";

// Settings such as open or closed, caps and page switches are read on page loads, together with the version of
// the catalog snapshot. The answer is kept at the edge for ten seconds, so a busy site reads the database
// a few times a minute instead of on every page view. An admin change clears the copy at once.
async function publicSite(request, env, ctx) {
  const cache = caches.default;
  const key = new Request(new URL("/api/site", request.url));
  const hit = await cache.match(key);
  if (hit) return hit;
  const [site, v] = await Promise.all([getSite(env.DB), snapshotVersion(env.DB)]);
  const res = json({ site, v, ...(isDemo(env) ? { demo: true } : {}) }, 200, { "cache-control": "public, max-age=10" });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

async function publicCatalog(request, env, ctx) {
  const url = new URL(request.url);
  const version = url.searchParams.get("v") || "";
  const versioned = /^\d{1,6}-\d{10,16}$/.test(version);
  const cache = caches.default;
  const key = new Request(new URL("/api/catalog" + (versioned ? "?v=" + version : ""), request.url));
  const hit = await cache.match(key);
  if (hit) return hit;

  const text = await getSnapshotText(env.DB);
  const res = new Response(text, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "x-content-type-options": "nosniff",
      // A versioned address never changes meaning, so it can be kept for a while. The plain address
      // is only a fallback and stays short.
      "cache-control": versioned ? "public, max-age=3600, s-maxage=3600" : "public, max-age=15, s-maxage=60",
    },
  });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/site" && request.method === "GET") return await publicSite(request, env, ctx);
      if (url.pathname === "/api/catalog" && request.method === "GET") {
        return await publicCatalog(request, env, ctx);
      }
      if (url.pathname === "/api/orders" || url.pathname.startsWith("/api/orders/")) {
        return await publicOrderRoute(request, env, ctx, url);
      }
      if (url.pathname.startsWith("/api/admin/")) {
        return await adminRoute(request, env, url, ctx);
      }
      if (url.pathname.startsWith("/api/")) {
        return json({ error: "Not found." }, 404);
      }
      return env.ASSETS.fetch(request);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status);
      console.error(err);
      return json({ error: "Something went wrong." }, 500);
    }
  },
};
