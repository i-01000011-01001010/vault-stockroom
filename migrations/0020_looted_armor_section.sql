-- Armor you find, as opposed to armor you craft or apparel you find, gets a section of its own.
-- It sits right after looted apparel, and the sections after it move down one place.
-- The two scout masks were listed with looted apparel; they belong here. Anything marked on them stays.
UPDATE sections SET sort = sort + 1 WHERE sort >= 7 AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'looted_armor');
INSERT OR IGNORE INTO sections (id, title, kind, sort, enabled) VALUES ('looted_armor', 'LOOTED ARMOR', 'loot', 7, 1);
UPDATE items SET section_id = 'looted_armor' WHERE id IN ('la-forest-scout-armor-mask', 'la-urban-scout-armor-mask') AND section_id = 'looted';
