-- Sample data for the read-only demo. Everything here is made up.
--
-- The catalog (items, plans, mods) comes from the migrations. This file only sets what the owner would
-- have chosen: what is learned, offered, wanted and priced, the site wording, and a few sample requests.
-- This file is the single source of truth for the demo's sample data. The public demo has no database: its answers
-- are built from the migrations plus this file by `npm run demo:build` (deploy:demo does it for you) and bundled
-- with the Worker as src/demo-data.generated.js. Run it again after editing this file.
-- To load the same data into a local, writable database for development:  npm run demo:local
-- Dates are written as 'now'. The build replaces them with a fixed date, so the output never changes by itself.

DELETE FROM push_subs;
DELETE FROM order_messages;
DELETE FROM order_events;
DELETE FROM orders;
DELETE FROM blocks;
DELETE FROM audit_log;
DELETE FROM item_state;
DELETE FROM mod_state;
DELETE FROM items WHERE source = 'custom';
DELETE FROM settings WHERE key IN ('public_snapshot', 'snapshot_v', 'snapshot_dirty', 'alerts');

INSERT INTO settings (key, value) VALUES ('site', '{"campName":"SAMPLE CAMP","inGameName":"SampleVaultDweller","discord":"sample.user","server":"PC / Xbox / PlayStation","tagline":"A demo of Vault Stockroom, a trade and collection board for Fallout 76 players. Everything here is sample data.","note":"Pick items, send a request, and the owner accepts, counters or declines it. In this demo nothing is saved or sent.","modsNote":"Legendary Modules are supplied by the owner. Some mods need an uncommon material, check the tag under each mod.","trade":{"acceptingCaps":true,"note":"Prices are a starting point and can be talked down."},"notice":{"enabled":false,"title":"","text":""},"defaultTheme":"auto"}')
  ON CONFLICT(key) DO UPDATE SET value = excluded.value;

-- Weapons, armor, under armor, apparel, serums and legendary mods: the first few of each are known and on offer.
INSERT INTO item_state (item_id, learned, offering, price_json, updated_at)
SELECT id, 1, 1,
       json_object('mode', 'all', 'lines', json_array(json_object('c', 'caps', 'n', 100 * (1 + rn % 5)))),
       datetime('now')
  FROM (SELECT id, row_number() OVER (ORDER BY name) AS rn FROM items WHERE section_id = 'weapons' AND deleted = 0)
 WHERE rn <= 18;

INSERT INTO item_state (item_id, learned, offering, price_json, updated_at)
SELECT id, 1, 1,
       json_object('mode', 'any', 'lines', json_array(json_object('c', 'caps', 'n', 400), json_object('c', 'bobbles', 'n', 2))),
       datetime('now')
  FROM (SELECT id, row_number() OVER (ORDER BY name) AS rn FROM items WHERE section_id = 'armor' AND deleted = 0)
 WHERE rn <= 6;

INSERT INTO item_state (item_id, learned, offering, price_json, updated_at)
SELECT id, 1, 1, json_object('mode', 'all', 'lines', json_array(json_object('c', 'caps', 'n', 150))), datetime('now')
  FROM (SELECT id, row_number() OVER (ORDER BY name) AS rn FROM items WHERE section_id = 'underarmor' AND deleted = 0)
 WHERE rn <= 5;

INSERT INTO item_state (item_id, learned, offering, price_json, updated_at)
SELECT id, 1, 1, json_object('mode', 'all', 'lines', json_array(json_object('c', 'caps', 'n', 50))), datetime('now')
  FROM (SELECT id, row_number() OVER (ORDER BY name) AS rn FROM items WHERE section_id = 'apparel' AND deleted = 0)
 WHERE rn <= 14;

INSERT INTO item_state (item_id, learned, offering, price_json, updated_at)
SELECT id, 1, 1, json_object('mode', 'all', 'lines', json_array(json_object('c', 'caps', 'n', 300))), datetime('now')
  FROM (SELECT id, row_number() OVER (ORDER BY name) AS rn FROM items WHERE section_id = 'serums' AND deleted = 0)
 WHERE rn <= 5;

INSERT INTO item_state (item_id, learned, offering, updated_at)
SELECT id, 1, 1, datetime('now')
  FROM (SELECT id, row_number() OVER (ORDER BY name) AS rn FROM items WHERE section_id = 'mods' AND deleted = 0)
 WHERE rn <= 12;

-- Looted items: a few on hand.
INSERT INTO item_state (item_id, learned, offering, qty_have, price_json, updated_at)
SELECT id, 1, 1, 1, json_object('mode', 'all', 'lines', json_array(json_object('c', 'caps', 'n', 250))), datetime('now')
  FROM (SELECT id, row_number() OVER (ORDER BY name) AS rn FROM items WHERE section_id = 'looted' AND deleted = 0)
 WHERE rn % 12 = 0 AND rn <= 120;

-- Plans: everything is wanted at first, then some are known, and a few spare copies are on offer.
INSERT INTO item_state (item_id, qty_want, updated_at)
SELECT id, 1, datetime('now') FROM items WHERE section_id = 'plans' AND deleted = 0;

UPDATE item_state SET qty_want = 0, learned = 1
 WHERE item_id IN (SELECT id FROM (SELECT id, row_number() OVER (ORDER BY name) AS rn FROM items WHERE section_id = 'plans' AND deleted = 0) WHERE rn % 9 = 0);

UPDATE item_state SET offering = 1, qty_have = 1, price_json = json_object('mode', 'all', 'lines', json_array(json_object('c', 'caps', 'n', 75)))
 WHERE item_id IN (SELECT id FROM (SELECT id, row_number() OVER (ORDER BY name) AS rn FROM items WHERE section_id = 'plans' AND deleted = 0) WHERE rn % 27 = 0);

-- A craftable is known when its plan is, so mark the plans behind everything on offer as known.
INSERT INTO item_state (item_id, learned, updated_at)
SELECT DISTINCT i.plan_id, 1, datetime('now') FROM items i
 WHERE i.plan_id IS NOT NULL AND i.id IN (SELECT item_id FROM item_state WHERE offering = 1)
ON CONFLICT(item_id) DO UPDATE SET learned = 1, qty_want = 0;

-- Standard mods learned for the offered weapons that have no plan of their own.
INSERT INTO mod_state (mod_id, learned, updated_at)
SELECT g.id, 1, datetime('now') FROM gear_mods g
 WHERE g.plan_id IS NULL AND g.item_id IN (SELECT item_id FROM item_state WHERE offering = 1 AND item_id LIKE 'wp-%');

-- Resources and ammo: some on hand to trade, some wanted.
INSERT INTO item_state (item_id, offering, qty_have, qty_want, price_json, updated_at)
SELECT id, 1, 400 * (1 + rn % 6), 0,
       json_object('mode', 'all', 'per', 100, 'lines', json_array(json_object('c', 'caps', 'n', 40))), datetime('now')
  FROM (SELECT id, row_number() OVER (ORDER BY name) AS rn FROM items WHERE section_id = 'resources' AND deleted = 0)
 WHERE rn % 3 = 0;

INSERT INTO item_state (item_id, qty_want, updated_at)
SELECT id, 500, datetime('now')
  FROM (SELECT id, row_number() OVER (ORDER BY name) AS rn FROM items WHERE section_id = 'resources' AND deleted = 0)
 WHERE rn % 3 = 1;

INSERT INTO item_state (item_id, offering, qty_have, price_json, updated_at)
SELECT id, 1, 1000 * (1 + rn % 4),
       json_object('mode', 'all', 'per', 100, 'lines', json_array(json_object('c', 'caps', 'n', 25))), datetime('now')
  FROM (SELECT id, row_number() OVER (ORDER BY name) AS rn FROM items WHERE section_id = 'ammo' AND deleted = 0)
 WHERE rn % 3 = 0;

-- Sample requests for the admin Orders tab.
INSERT INTO orders (id, token_hash, created_at, updated_at, status, ign, discord, discord_ok, items, message, offers, caps)
SELECT 'DEMO0001', 'demo', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 hours'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 hours'), 'new',
       'WastelandWanderer', 'wanderer.sample', 1,
       json_array(json_object('id', i.id, 'name', i.name, 'level', 'MAX')), 'Could you craft this for the weekend event?', NULL, 300
  FROM items i WHERE i.id = (SELECT item_id FROM item_state WHERE offering = 1 AND item_id IN (SELECT id FROM items WHERE section_id = 'weapons') ORDER BY item_id LIMIT 1);

INSERT INTO orders (id, token_hash, created_at, updated_at, status, ign, discord, discord_ok, items, message, owner_note)
SELECT 'DEMO0002', 'demo', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-20 hours'), 'accepted',
       'ScrapCollector', NULL, 0,
       json_array(json_object('id', i.id, 'name', i.name)), 'Thanks in advance.', 'Meet me at my camp tonight.'
  FROM items i WHERE i.id = (SELECT item_id FROM item_state WHERE offering = 1 AND item_id IN (SELECT id FROM items WHERE section_id = 'armor') ORDER BY item_id LIMIT 1);

INSERT INTO orders (id, token_hash, created_at, updated_at, status, ign, discord, discord_ok, items, counter_text)
SELECT 'DEMO0003', 'demo', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days'), 'countered',
       'NukaCrafter', 'nuka.sample', 0,
       json_array(json_object('id', i.id, 'name', i.name)), 'I can do it for 450 caps if you bring the rare materials.'
  FROM items i WHERE i.id = (SELECT item_id FROM item_state WHERE offering = 1 AND item_id IN (SELECT id FROM items WHERE section_id = 'serums') ORDER BY item_id LIMIT 1);

INSERT INTO order_events (order_id, at, actor, action, note)
SELECT id, created_at, 'visitor', 'sent', NULL FROM orders;
INSERT INTO order_events (order_id, at, actor, action, note) VALUES
  ('DEMO0002', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-20 hours'), 'owner', 'accepted', 'Meet me at my camp tonight.'),
  ('DEMO0003', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days', '+30 minutes'), 'owner', 'countered', NULL);
