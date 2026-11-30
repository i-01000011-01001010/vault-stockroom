-- One three star mod was missing the second half of its name. Only the label changes, so anything marked on it stays.
UPDATE items SET name = 'Lucky Hit' WHERE id = 'm3-lucky' AND name = 'Lucky';
