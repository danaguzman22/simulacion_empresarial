-- Read-only preflight for 0037_game_create_audit. It changes nothing.
-- 0037 widens the CHECK of game_lifecycle_changes.operation (adds 'create') and REPLACES guard_game_lifecycle_change.
-- No table, column or row changes; existing audit rows are not touched.
-- 1. The CHECK it replaces, as 0017 created it. Expected: 1 row with the 4 current operations.
SELECT conname, pg_get_constraintdef(oid) AS definition FROM pg_constraint
WHERE conrelid = 'public.game_lifecycle_changes'::regclass AND conname = 'game_lifecycle_changes_operation_valid';
-- 2. Existing rows: every one must fit the new CHECK (it only adds a value). Expected: only these 4 operations.
SELECT operation, count(*) AS rows FROM public.game_lifecycle_changes GROUP BY operation ORDER BY 1;
-- 3. The guard it replaces must be the 0018 version: compare this md5 with the local database before 0037.
SELECT md5(prosrc) AS guard_md5 FROM pg_proc WHERE oid = 'public.guard_game_lifecycle_change()'::regprocedure;
-- 4. Which trigger uses it (expected: one on game_lifecycle_changes) and that nobody else replaced it.
SELECT tgname, tgrelid::regclass AS on_table FROM pg_trigger
WHERE tgfoid = 'public.guard_game_lifecycle_change()'::regprocedure AND NOT tgisinternal;
-- 5. Informative: games without a creation record (they stay without one; no backfill).
SELECT count(*) AS games_without_creation_record FROM public.games g
WHERE NOT EXISTS (SELECT 1 FROM public.game_lifecycle_changes c WHERE c.game_id = g.id AND c.operation IN ('create','create_from_previous'));
