import { test } from "node:test";
import assert from "node:assert/strict";
import { isDemo, refuseInDemo } from "../../src/demo.js";
import { requireAdmin } from "../../src/auth.js";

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
