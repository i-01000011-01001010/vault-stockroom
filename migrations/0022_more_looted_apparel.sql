-- Four more looted apparel items, marked tradable. They start as not collected, so tick them in the admin once you have one.
INSERT OR IGNORE INTO items (id, section_id, source, name, categories, catalog_version, deleted, tradable) VALUES
('la-pollys-old-head', 'looted', 'catalog', 'Polly''s Old Head', '["headwear"]', '2026.11.30', 0, 1),
('la-pompadour-wig', 'looted', 'catalog', 'Pompadour Wig', '["headwear"]', '2026.11.30', 0, 1),
('la-presidential-power-suit', 'looted', 'catalog', 'Presidential "Power" Suit', '["outfit"]', '2026.11.30', 0, 1),
('la-prisoner-collar', 'looted', 'catalog', 'Prisoner Collar', '["headwear"]', '2026.11.30', 0, 1);
INSERT OR IGNORE INTO item_state (item_id) SELECT id FROM items WHERE id IN ('la-pollys-old-head', 'la-pompadour-wig', 'la-presidential-power-suit', 'la-prisoner-collar');
