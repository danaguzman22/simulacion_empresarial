-- Read-only preflight for 0038_campaign_roles. It changes nothing.
-- 0038 ADDS the table campaign_role_changes with its guard, a deferred check that makes the record mandatory for every
-- Co-Master or Observer added, removed or changed, and a guard that keeps the Master of a campaign; and REPLACES four
-- functions so that they accept the Co-Master where they accepted only the Master. No existing row changes.
-- 1. The table does not exist yet. Expected: NULL.
SELECT to_regclass('public.campaign_role_changes') AS campaign_role_changes;
-- 2. The four functions it replaces must be the current versions (0021, 0023, 0025 and 0036). The md5 ignores CR, so a
--    database migrated from CRLF or LF files gives the same value. Expected, as in the local database before 0038:
--    game_assignment_candidates 709b14e930c905ec860ec838243af010
--    guard_game_goal            4bcf49d3435db63c26b4306b437e5bea
--    guard_game_situation       f27ea0d0ca7c01b447d5fcc8648f9cca
--    guard_rule_configuration   95f2035cae0a5074df480da1791dc9d9
SELECT p.proname, md5(replace(pg_get_functiondef(p.oid), chr(13), '')) AS definition_md5
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('game_assignment_candidates','guard_game_goal','guard_game_situation','guard_rule_configuration')
ORDER BY 1;
-- 3. The triggers that use the three guards (they keep pointing to them; nothing else changes).
SELECT tgname, tgrelid::regclass AS on_table, tgfoid::regproc AS function FROM pg_trigger
WHERE tgfoid IN ('public.guard_game_goal()'::regprocedure, 'public.guard_game_situation()'::regprocedure, 'public.guard_rule_configuration()'::regprocedure)
  AND NOT tgisinternal ORDER BY 3, 1;
-- 4. Who may run the candidates function (must stay: only service_role, besides the owner).
SELECT grantee, privilege_type FROM information_schema.routine_privileges
WHERE routine_schema = 'public' AND routine_name = 'game_assignment_candidates' ORDER BY 1;
-- 5. Informative: campaign roles today. Co-Masters and Observers that already exist have no history (no backfill).
SELECT role, count(*) AS people FROM public.campaign_members GROUP BY role ORDER BY 1;
-- 6. Campaigns by number of Masters. The new guard keeps each Master; it does not create or remove any. Expected:
--    every campaign with exactly 1 (no row with masters <> 1).
SELECT c.id AS campaign_id, c.name, count(m.id) AS masters FROM public.campaigns c
LEFT JOIN public.campaign_members m ON m.campaign_id = c.id AND m.role = 'master'
GROUP BY c.id, c.name HAVING count(m.id) <> 1 ORDER BY 2;
-- 7. Triggers on campaign_members today (0030 institution, 0036 D-48). 0038 adds two; none is replaced. Expected:
--    campaign_members_institution_guard and campaign_members_not_game_member.
SELECT tgname, tgfoid::regproc AS function FROM pg_trigger
WHERE tgrelid = 'public.campaign_members'::regclass AND NOT tgisinternal ORDER BY 1;
