-- A request can now carry items offered from the wanted board, and a number of caps.
ALTER TABLE orders ADD COLUMN offers TEXT;
ALTER TABLE orders ADD COLUMN caps INTEGER;
