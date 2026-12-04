-- Read-only preflight for 0040_kpi_adjustments. It changes nothing.
-- 0040 ADDS three nullable columns to game_kpi_changes (adjust_mode, adjust_amount, public_reason), two CHECKs and a
-- BEFORE INSERT check. Existing rows are not touched (the new columns stay null).
-- 1. The columns do not exist yet. Expected: 0 rows.
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'game_kpi_changes' AND column_name IN ('adjust_mode', 'adjust_amount', 'public_reason');
-- 2. Existing changes by source: they all keep null in the new columns, which both new CHECKs accept. Informative.
SELECT source, count(*) AS changes FROM public.game_kpi_changes GROUP BY source ORDER BY 1;
-- 3. Triggers on game_kpi_changes today (0040 adds game_kpi_changes_adjustment_check; none is replaced).
SELECT tgname, tgfoid::regproc AS function FROM pg_trigger WHERE tgrelid = 'public.game_kpi_changes'::regclass AND NOT tgisinternal ORDER BY 1;
-- 4. Its CHECK constraints today (0040 adds game_kpi_changes_adjust_valid and game_kpi_changes_reason_valid).
SELECT conname FROM pg_constraint WHERE conrelid = 'public.game_kpi_changes'::regclass AND contype = 'c' ORDER BY 1;
-- 5. The function name is free. Expected: NULL.
SELECT to_regprocedure('public.check_game_kpi_adjustment()') AS existing_function;
