// Builds the demo's fixed sample answers. Not part of the Worker.
//
// It applies the migrations and seed/demo.sql to a throwaway in-memory SQLite database, runs the REAL request
// handlers against it, and records what they answer. The result is a JavaScript module the Worker bundles, so a
// demo visit does no database work at all. The clock is frozen, so building twice gives identical output.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { d1 } from "./d1-shim.mjs";
import { DEMO_ADMIN_GETS } from "../../src/demo.js";
import { siteData } from "../../src/index.js";
import { getSnapshotText } from "../../src/db.js";
import { adminRoute } from "../../src/admin.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const OUTPUT = path.join(root, "src", "demo-data.generated.js");

/** The sample data's date comes from the newest catalog version, so it only moves when the catalog does. */
function frozenClock(sqlite) {
  const row = sqlite.prepare("SELECT MAX(catalog_version) AS v FROM items").get();
  const m = /^(\d{4})\.(\d{1,2})\.(\d{1,2})/.exec((row && row.v) || "");
  const day = m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : "2026-01-01";
  return `${day}T12:00:00.000Z`;
}

async function withFrozenTime(iso, fn) {
  const RealDate = Date;
  const at = new RealDate(iso).getTime();
  class FrozenDate extends RealDate {
    constructor(...args) { if (args.length) super(...args); else super(at); }
    static now() { return at; }
  }
  globalThis.Date = FrozenDate;
  try { return await fn(); } finally { globalThis.Date = RealDate; }
}

export async function buildDemoData() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)");
  const files = fs.readdirSync(path.join(root, "migrations")).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    sqlite.exec(fs.readFileSync(path.join(root, "migrations", f), "utf8"));
    sqlite.prepare("INSERT INTO d1_migrations (name) VALUES (?)").run(f);
  }
  const clock = frozenClock(sqlite);
  const sqliteClock = clock.slice(0, 19).replace("T", " ");
  const seed = fs.readFileSync(path.join(root, "seed", "demo.sql"), "utf8").replaceAll("'now'", `'${sqliteClock}'`);
  sqlite.exec(seed);

  const db = d1(sqlite);
  const env = { DB: db, DEMO_MODE: "1" };
  const responses = {};

  await withFrozenTime(clock, async () => {
    const site = await siteData(db, env);
    responses["/api/site"] = { body: JSON.stringify(site), headers: {} };
    responses["/api/catalog"] = { body: await getSnapshotText(db), headers: {} };
    for (const p of DEMO_ADMIN_GETS) {
      const url = new URL("https://demo.invalid" + p);
      const res = await adminRoute(new Request(url), env, url, { waitUntil() {} });
      if (res.status !== 200) throw new Error(`Building ${p} failed with status ${res.status}`);
      const headers = {};
      const disposition = res.headers.get("content-disposition");
      if (disposition) headers["content-disposition"] = disposition;
      responses[p] = { body: await res.text(), headers };
    }
  });

  const header = [
    "// GENERATED FILE. Do not edit by hand.",
    "// Built by scripts/gen-demo-data.mjs from migrations/, catalog/ and seed/demo.sql.",
    "// It holds the fixed answers the read-only demo serves, so the demo never touches a database.",
    "// After changing the catalog, a migration or seed/demo.sql, run:  npm run demo:build",
    "",
  ].join("\n");
  const lines = Object.keys(responses).sort().map((k) => `    ${JSON.stringify(k)}: ${JSON.stringify(responses[k])},`);
  return `${header}export default {\n  clock: ${JSON.stringify(clock)},\n  responses: {\n${lines.join("\n")}\n  },\n};\n`;
}
