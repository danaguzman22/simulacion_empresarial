-- Read-only preflight for 0039_card_ability_uses. It changes nothing.
-- 0039 ADDS the table card_ability_uses and its guard. No existing row changes.
-- 1. The table does not exist yet. Expected: NULL.
SELECT to_regclass('public.card_ability_uses') AS card_ability_uses;
-- 2. What the guard reuses must be there: the "game running" rule of the reveals (0031) and the lifecycle check.
--    Expected: 2 rows.
SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('secret_reveal_execution_open', 'lifecycle_mutation_allowed') ORDER BY 1;
-- 3. The foreign key target: the unique (id, game_id, campaign_id) of game_role_cards. Expected: 1 row.
SELECT conname FROM pg_constraint WHERE conrelid = 'public.game_role_cards'::regclass AND contype IN ('u','p')
  AND pg_get_constraintdef(oid) ILIKE '%(id, game_id, campaign_id)%'
UNION ALL
SELECT indexrelid::regclass::text FROM pg_index WHERE indrelid = 'public.game_role_cards'::regclass AND indisunique
  AND pg_get_indexdef(indexrelid) ILIKE '%(id, game_id, campaign_id)%';
-- 4. Informative: abilities in game cards today, by type and limit, and any with a useLimit that is not a whole
--    number (the guard treats those as "no limit"). Expected for the last query: 0.
SELECT a->>'type' AS type, a->>'useScope' AS scope, a->>'useLimit' AS use_limit, count(*) AS abilities
FROM public.game_role_cards c, jsonb_array_elements(c.abilities) a GROUP BY 1, 2, 3 ORDER BY 1, 2, 3;
SELECT count(*) AS odd_limits FROM public.game_role_cards c, jsonb_array_elements(c.abilities) a
WHERE a ? 'useLimit' AND jsonb_typeof(a->'useLimit') NOT IN ('number','null');
-- 5. Informative: games running now (their participants could start using abilities right after 0039).
SELECT status, count(*) AS games FROM public.games WHERE status IN ('active','paused') GROUP BY 1 ORDER BY 1;
