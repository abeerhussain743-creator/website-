-- Rescale the original sample deals so existing workspaces show a $40,000 pipeline.
-- Only rows that still have the first seed amounts are updated.
update deals set value_cents = 610000, updated_at = now()
 where title = 'Northwind expansion' and value_cents = 4200000;
update deals set value_cents = 1290000, updated_at = now()
 where title = 'Lumen annual' and value_cents = 8900000;
update deals set value_cents = 320000, updated_at = now()
 where title = 'Harbor AI pilot' and value_cents = 1500000;
update deals set value_cents = 1680000, updated_at = now()
 where title = 'Brightpath enterprise' and value_cents = 12500000;
update deals set value_cents = 100000, updated_at = now()
 where title = 'Orbit starter' and value_cents = 480000;
