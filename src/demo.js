// Demo mode. A demo is a second deployment of the same code, with made-up sample data, that anyone can click
// around in. It is switched on with the variable DEMO_MODE=1 and changes nothing else about the code.
//
//   - Reading is allowed everywhere. Every save, delete, import, request and message is refused.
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
