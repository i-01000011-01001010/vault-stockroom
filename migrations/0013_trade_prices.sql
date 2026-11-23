-- What the owner would like in return for an item: caps, leader bobbleheads, and a short note.
ALTER TABLE item_state ADD COLUMN price_caps INTEGER NOT NULL DEFAULT 0;
ALTER TABLE item_state ADD COLUMN price_bobbles INTEGER NOT NULL DEFAULT 0;
ALTER TABLE item_state ADD COLUMN price_note TEXT;
