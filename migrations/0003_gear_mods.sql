-- Standard weapon and armor mods (not legendary mods).
-- gear_mods holds the catalog definitions; mod_state holds the owner's "learned" ticks,
-- so a catalog update never overwrites what the owner has marked.

CREATE TABLE gear_mods (
  id              TEXT PRIMARY KEY,
  item_id         TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  piece           TEXT,
  slot            TEXT NOT NULL,
  slot_sort       INTEGER NOT NULL,
  sort            INTEGER NOT NULL,
  name            TEXT NOT NULL,
  learn           TEXT,
  plan            TEXT,
  loot_only       INTEGER NOT NULL DEFAULT 0,
  catalog_version TEXT
);
CREATE INDEX idx_gear_mods_item ON gear_mods(item_id);

CREATE TABLE mod_state (
  mod_id     TEXT PRIMARY KEY REFERENCES gear_mods(id) ON DELETE CASCADE,
  learned    INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT
);
