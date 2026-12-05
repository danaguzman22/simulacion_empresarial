-- 0037 (#107): the creation of a campaign's FIRST game is audited in game_lifecycle_changes, like its deletion.
-- Later games are already audited as 'create_from_previous'. Games created before 0037 get no record (no backfill:
-- who created them and when is not known for sure).
-- No table, column or row changes: it widens the operation CHECK and REPLACES guard_game_lifecycle_change with
-- the 0018 version word for word plus the rules for 'create'.
ALTER TABLE public.game_lifecycle_changes DROP CONSTRAINT game_lifecycle_changes_operation_valid;
--> statement-breakpoint
ALTER TABLE public.game_lifecycle_changes ADD CONSTRAINT game_lifecycle_changes_operation_valid
  CHECK (operation IN ('finish','reset','delete','create_from_previous','create'));
--> statement-breakpoint
-- 'create' is accepted only when it is true: the actor is Master or Co-Master of the campaign (same rule as the
-- app, canCreateGame), the game belongs to that campaign and was inserted in this same transaction (its xmin, and
-- its created_at is this transaction's now(): an old game merely modified in this transaction does not qualify),
-- details name that game and its number, and the game has no creation record yet.
CREATE OR REPLACE FUNCTION public.guard_game_lifecycle_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  -- Permit only the FK's ON DELETE SET NULL; no audit content may be edited.
  IF TG_OP='UPDATE' AND OLD.game_id IS NOT NULL AND NEW.game_id IS NULL
   AND pg_trigger_depth()>1 AND (to_jsonb(NEW)-'game_id')=(to_jsonb(OLD)-'game_id')
   AND NOT EXISTS(SELECT 1 FROM public.games WHERE id=OLD.game_id)
   AND public.lifecycle_mutation_allowed(OLD.game_id,ARRAY['delete']) THEN RETURN NEW; END IF;
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'Game lifecycle audit is immutable';
  END IF;

  IF NEW.operation NOT IN ('finish','reset','delete','create_from_previous','create') THEN
    RAISE EXCEPTION 'Invalid game lifecycle operation';
  END IF;

  IF NEW.operation IN ('reset','delete') AND NOT EXISTS(
   SELECT 1 FROM public.games g JOIN public.campaign_members m ON m.campaign_id=g.campaign_id
   WHERE g.id=NEW.game_id AND g.campaign_id=NEW.campaign_id AND m.profile_id=NEW.actor_id AND m.role='master'
    AND ((NEW.operation='delete' AND g.status<>'completed') OR (NEW.operation='reset' AND g.status IN ('draft','ready','active','paused','evaluation')))
    AND NEW.details->>'subjectGameId'=g.id::text
    AND NOT EXISTS(SELECT 1 FROM public.games later WHERE later.campaign_id=g.campaign_id AND later.sequence>g.sequence)
  ) THEN RAISE EXCEPTION 'Lifecycle mutation requires the last noncompleted game and its Master'; END IF;

  IF NEW.operation='create' AND NOT EXISTS(
   SELECT 1 FROM public.games g JOIN public.campaign_members m ON m.campaign_id=g.campaign_id
   WHERE g.id=NEW.game_id AND g.campaign_id=NEW.campaign_id AND m.profile_id=NEW.actor_id AND m.role IN ('master','co_master')
    AND g.xmin=pg_current_xact_id()::xid AND g.created_at=now()
    AND NEW.details->>'subjectGameId'=g.id::text AND NEW.details->>'sequence'=g.sequence::text
    AND NOT EXISTS(SELECT 1 FROM public.game_lifecycle_changes c WHERE c.game_id=g.id AND c.operation IN ('create','create_from_previous'))
  ) THEN RAISE EXCEPTION 'GAME_CREATE_AUDIT_INVALID'; END IF;
  NEW.transaction_id := pg_current_xact_id()::text;
  NEW.created_at := clock_timestamp();
  RETURN NEW;
END;
$$;
