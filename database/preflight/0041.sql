-- Read-only preflight for 0041_in_game_edits. It changes nothing.
-- 0041 ADDS two history tables (game_role_card_changes, game_detail_changes), a CHECK on games.name, three functions
-- with their triggers, and REPLACES guard_role_card() and guard_game_lifecycle_change(). No existing row is changed.
-- 1. No game has a blank name (the new CHECK games_name_not_blank would fail). Expected: 0.
SELECT count(*) AS blank_names FROM public.games WHERE length(btrim(name)) < 1;
-- 2. The new tables do not exist yet. Expected: NULL, NULL.
SELECT to_regclass('public.game_role_card_changes') AS card_changes, to_regclass('public.game_detail_changes') AS detail_changes;
-- 3. The new functions do not exist yet. Expected: NULL, NULL, NULL.
SELECT to_regprocedure('public.guard_game_change_history()') AS guard_history,
       to_regprocedure('public.record_game_role_card_change()') AS record_card,
       to_regprocedure('public.record_game_detail_change()') AS record_detail;
-- 4. The two functions 0041 replaces exist today (both must say the name, not NULL).
SELECT to_regprocedure('public.guard_role_card()') AS guard_role_card,
       to_regprocedure('public.guard_game_lifecycle_change()') AS guard_lifecycle,
       to_regprocedure('public.lifecycle_mutation_allowed(uuid, text[])') AS lifecycle_mutation_allowed;
-- 5. Their current text, to compare with the new one (informative: copy it before applying, as the backup of the rules).
SELECT p.proname, md5(pg_get_functiondef(p.oid)) AS definition_md5 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('guard_role_card', 'guard_game_lifecycle_change') ORDER BY 1;
-- 6. Triggers on games and game_role_cards today (0041 adds games_record_detail_changes and game_role_cards_record_changes).
SELECT tgrelid::regclass AS table_name, tgname FROM pg_trigger
WHERE tgrelid IN ('public.games'::regclass, 'public.game_role_cards'::regclass) AND NOT tgisinternal ORDER BY 1, 2;
-- 7. Games by state (informative: from 0041 on, only draft or ready games that never started can be deleted,
--    and a game in evaluation cannot be reset).
SELECT status, count(*) AS games, count(*) FILTER (WHERE started_at IS NOT NULL) AS started FROM public.games GROUP BY status ORDER BY 1;
-- 8. The last applied migration. Expected: the 0040 entry is the last one (41 rows).
SELECT count(*) AS applied, max(created_at) AS last_created_at FROM drizzle.__drizzle_migrations;
