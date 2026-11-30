-- The Bomber Jacket was in the list but not offered, and its tradable status was never set.
-- It can be traded, so it is now marked tradable, offered, and given its source (a quest reward).
UPDATE items SET tradable = 1, obtained_from = 'quest', obtained_note = 'Quest reward (Forbidden Knowledge, Breaking Radio Silence)'
  WHERE id = 'la-bomber-jacket';
UPDATE item_state SET offering = 1 WHERE item_id = 'la-bomber-jacket';
