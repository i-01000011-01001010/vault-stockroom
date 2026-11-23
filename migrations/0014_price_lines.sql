-- Asking prices become a list of lines, each an amount in a currency, so the owner can add or retire
-- currencies. The caps and bobblehead columns from 0013 are carried over and then left unused.
ALTER TABLE item_state ADD COLUMN price_json TEXT;

UPDATE item_state
   SET price_json = json_object('mode', 'all', 'lines', json_array(
         json_object('c', 'caps', 'n', price_caps), json_object('c', 'bobbles', 'n', price_bobbles)))
 WHERE price_caps > 0 AND price_bobbles > 0;

UPDATE item_state
   SET price_json = json_object('mode', 'all', 'lines', json_array(json_object('c', 'caps', 'n', price_caps)))
 WHERE price_caps > 0 AND price_bobbles = 0;

UPDATE item_state
   SET price_json = json_object('mode', 'all', 'lines', json_array(json_object('c', 'bobbles', 'n', price_bobbles)))
 WHERE price_caps = 0 AND price_bobbles > 0;
