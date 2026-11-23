-- Message thread on each work order, browser notification subscriptions, and
-- two small order fields: whether the visitor is fine with a Discord message, and
-- the Discord forum post (thread) that mirrors the order, when thread mode is on.

ALTER TABLE orders ADD COLUMN discord_ok INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN discord_thread TEXT;

CREATE TABLE order_messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id   TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  at         TEXT NOT NULL,
  from_owner INTEGER NOT NULL DEFAULT 0,
  body       TEXT NOT NULL
);
CREATE INDEX idx_order_messages_order ON order_messages(order_id, id);

-- One row per browser that asked to be notified about a request. Only the push
-- address is stored; the notification itself carries no content.
CREATE TABLE push_subs (
  endpoint   TEXT PRIMARY KEY,
  order_id   TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_push_subs_order ON push_subs(order_id);
