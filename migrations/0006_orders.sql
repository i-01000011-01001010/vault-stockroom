-- Work orders: requests sent by visitors, answered by the owner on the website.
-- Visitors are never required to sign in. Each order gets a private link (token).
-- Only a hash of the visitor's address is kept, for rate limiting and the block list.

CREATE TABLE orders (
  id           TEXT PRIMARY KEY,
  token_hash   TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'new'
               CHECK (status IN ('new', 'accepted', 'denied', 'countered', 'completed', 'cancelled')),
  ign          TEXT,
  discord      TEXT,
  items        TEXT,
  wants_text   TEXT,
  offering     TEXT,
  message      TEXT,
  owner_note   TEXT,
  counter_text TEXT,
  ip_hash      TEXT
);
CREATE INDEX idx_orders_created ON orders(created_at);
CREATE INDEX idx_orders_ip ON orders(ip_hash, created_at);

CREATE TABLE order_events (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  at       TEXT NOT NULL,
  actor    TEXT NOT NULL,
  action   TEXT NOT NULL,
  note     TEXT
);
CREATE INDEX idx_order_events_order ON order_events(order_id);

CREATE TABLE blocks (
  ip_hash    TEXT PRIMARY KEY,
  reason     TEXT,
  created_at TEXT NOT NULL
);
