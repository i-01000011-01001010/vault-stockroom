-- Item info and a round of data fixes.
-- New item fields: tradable (empty means not checked yet, 1 yes, 0 no), where it comes from, and a short note on that.
-- For a plan, tradable means "the item it crafts can be traded".
-- Owned items can now be wanted too, so wants left over on things already known are cleared first
-- (the public Wanted Board shows exactly what it showed before this change).
-- Items that cannot be traded, or that do not exist, are removed for good. Past requests keep their own copy of the name.

ALTER TABLE items ADD COLUMN tradable INTEGER;
ALTER TABLE items ADD COLUMN obtained_from TEXT;
ALTER TABLE items ADD COLUMN obtained_note TEXT;

-- Stale wants on things already known or owned (not stock, where wanting more is normal).
UPDATE item_state SET qty_want = 0
WHERE qty_want > 0
  AND item_id IN (SELECT id FROM items WHERE section_id NOT IN (SELECT id FROM sections WHERE kind = 'stock'))
  AND (
    qty_have > 0
    OR CASE
         WHEN EXISTS (SELECT 1 FROM items c JOIN items p ON p.id = c.plan_id AND p.deleted = 0 WHERE c.id = item_state.item_id)
         THEN COALESCE((SELECT ps.learned FROM item_state ps WHERE ps.item_id = (SELECT plan_id FROM items WHERE id = item_state.item_id)), 0)
         ELSE learned
       END = 1
  );

-- Removed for good: scout armor sets (not craftable), Atomic Shop and Fallout 1st items, the Ghillie Suit with its hood and the
-- Mercenary Outfit (craftable but not tradable), a coat that does not exist, and a duplicate of an item that is already crafted.
DELETE FROM mod_state WHERE mod_id IN (SELECT id FROM gear_mods WHERE item_id IN
  ('ar-forest-scout', 'ar-urban-scout', 'la-american-tank-helmet', 'la-american-trucker-cap', 'la-black-eyepatch', 'ap-ghillie-suit', 'ap-ghillie-suit-hood', 'ap-mercenary-outfit', 'la-blue-ridge-caravan-coat', 'la-pint-sized-phantom-outfit'));
DELETE FROM gear_mods WHERE item_id IN
  ('ar-forest-scout', 'ar-urban-scout', 'la-american-tank-helmet', 'la-american-trucker-cap', 'la-black-eyepatch', 'ap-ghillie-suit', 'ap-ghillie-suit-hood', 'ap-mercenary-outfit', 'la-blue-ridge-caravan-coat', 'la-pint-sized-phantom-outfit');
DELETE FROM item_state WHERE item_id IN
  ('ar-forest-scout', 'ar-urban-scout', 'la-american-tank-helmet', 'la-american-trucker-cap', 'la-black-eyepatch', 'ap-ghillie-suit', 'ap-ghillie-suit-hood', 'ap-mercenary-outfit', 'la-blue-ridge-caravan-coat', 'la-pint-sized-phantom-outfit');
UPDATE items SET plan_id = NULL WHERE plan_id IN ('ar-forest-scout', 'ar-urban-scout');
UPDATE items SET variant_of = NULL WHERE variant_of IN ('ar-forest-scout', 'ar-urban-scout');
DELETE FROM items WHERE id IN
  ('ar-forest-scout', 'ar-urban-scout', 'la-american-tank-helmet', 'la-american-trucker-cap', 'la-black-eyepatch', 'ap-ghillie-suit', 'ap-ghillie-suit-hood', 'ap-mercenary-outfit', 'la-blue-ridge-caravan-coat', 'la-pint-sized-phantom-outfit');

-- New: a looted helmet.
INSERT OR IGNORE INTO items (id, section_id, source, name, categories, catalog_version, deleted, tradable, obtained_from)
VALUES ('la-army-helmet', 'looted', 'catalog', 'Army Helmet', '["headwear"]', '2026.11.29', 0, 1, 'loot');
INSERT OR IGNORE INTO item_state (item_id) SELECT id FROM items WHERE id = 'la-army-helmet';

-- Confirmed tradable once crafted. The coat's plan is sold by a vendor for stamps.
UPDATE items SET tradable = 1 WHERE id IN ('ap-pint-sized-phantom-outfit', 'pl-pint-sized-phantom-outfit');
UPDATE items SET tradable = 1, obtained_from = 'vendor', obtained_note = 'Plan bought from Giuseppe with stamps'
  WHERE id IN ('ap-trench-runners-coat', 'pl-trench-runner-s-coat');

-- Plans whose crafted item cannot be traded.
UPDATE items SET tradable = 0, obtained_from = 'quest', obtained_note = 'Plan comes from a quest' WHERE id = 'pl-mercenary-outfit';
UPDATE items SET tradable = 0 WHERE id IN ('pl-ghillie-suit', 'pl-ghillie-suit-hood');

-- Section names say what the lists hold. Only the original names change, so a name you picked yourself stays.
UPDATE sections SET title = 'CRAFTED LEGENDARY MODS' WHERE id = 'mods' AND title = 'LEGENDARY MODS';
UPDATE sections SET title = 'CRAFTED WEAPONS' WHERE id = 'weapons' AND title = 'WEAPONS';
UPDATE sections SET title = 'CRAFTED ARMOR' WHERE id = 'armor' AND title = 'ARMOR';
UPDATE sections SET title = 'CRAFTED UNDERARMOR' WHERE id = 'underarmor' AND title = 'UNDER ARMOR';
