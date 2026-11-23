// Owner settings that are not part of the public catalog snapshot.
//
// "site" (public, in the snapshot) holds the camp details, the store open/closed switch,
// the visitor contact options and the notification wording. "alerts" (private) holds the
// Discord webhook, so the webhook address is never sent to visitors.

export const WEBHOOK = /^https:\/\/(?:(?:ptb|canary)\.)?(?:discord|discordapp)\.com\/api(?:\/v\d+)?\/webhooks\/\d+\/[\w-]+$/;

export async function getSite(db) {
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'site'").first();
  try {
    const v = JSON.parse((row && row.value) || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

export function storeIsOpen(site) {
  return !(site && site.store && site.store.open === false);
}

export function pushEnabled(site) {
  return !(site && site.notify && site.notify.push === false);
}

/** Discord alert settings. Off until the owner turns them on. The webhook is pasted in the admin, so
 *  installing needs no Cloudflare variables or secrets. */
export async function getAlerts(db) {
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'alerts'").first();
  let v = {};
  try {
    v = JSON.parse((row && row.value) || "{}") || {};
  } catch {
    v = {};
  }
  const fromAdmin = typeof v.webhook === "string" && WEBHOOK.test(v.webhook) ? v.webhook : "";
  return {
    enabled: v.enabled === true,
    threads: !!v.threads,
    url: fromAdmin,
  };
}
