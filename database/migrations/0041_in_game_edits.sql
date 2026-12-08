-- 0041 (#155): editing during the game, with history. Forward-only; no trigger is disabled and nothing existing is
-- rewritten. What it does:
-- 1. ADDS game_role_card_changes and game_detail_changes (empty): the history of the changes, written ONLY by the
--    database, immutable (deleted only together with their game, by the audited lifecycle "delete").
-- 2. ADDS the CHECK games_name_not_blank (the preflight confirms that no existing game has a blank name).
-- 3. REPLACES guard_role_card (0026): the cards of an ACTIVE or PAUSED game accept a change of their texts,
--    responsibilities, modifiers, weaknesses, restrictions, abilities (name, description, condition and limit: not
--    below the uses already spent, or unlimited; never their number, order, type or scope) and the secret reveal
--    configuration (limit not below the reveals already used), only by the Master or the Co-Master (updated_by).
--    Department, archetype, visual identity and identity stay frozen. Evaluation and completed: frozen as before.
-- 4. ADDS the triggers that write the history: one row per changed field of a card while the game is active or
--    paused; one row per change of a game's name or description (any state), with the actor the app declares in the
--    transaction (nexus.detail_actor), who must be the Master or the Co-Master of the campaign.
-- 5. REPLACES guard_game_lifecycle_change (0037): "delete" only for a game that never started (draft or ready, never
--    started nor reset); "reset" no longer in evaluation (D-58). Everything else is unchanged.
CREATE TABLE "game_detail_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"campaign_id" uuid NOT NULL,
	"actor_id" uuid NOT NULL,
	"field" text NOT NULL,
	"before" text,
	"after" text,
	"transaction_id" text DEFAULT pg_current_xact_id()::text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_detail_changes_field_valid" CHECK ("game_detail_changes"."field" in ('name','description'))
);
--> statement-breakpoint
ALTER TABLE "game_detail_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "game_role_card_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"campaign_id" uuid NOT NULL,
	"card_id" uuid NOT NULL,
	"actor_id" uuid NOT NULL,
	"field" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"transaction_id" text DEFAULT pg_current_xact_id()::text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "game_role_card_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "game_detail_changes" ADD CONSTRAINT "game_detail_changes_game_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_detail_changes" ADD CONSTRAINT "game_detail_changes_campaign_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_detail_changes" ADD CONSTRAINT "game_detail_changes_actor_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_role_card_changes" ADD CONSTRAINT "game_role_card_changes_game_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_role_card_changes" ADD CONSTRAINT "game_role_card_changes_campaign_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_role_card_changes" ADD CONSTRAINT "game_role_card_changes_card_fk" FOREIGN KEY ("card_id") REFERENCES "public"."game_role_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_role_card_changes" ADD CONSTRAINT "game_role_card_changes_actor_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_detail_changes_game_idx" ON "game_detail_changes" USING btree ("game_id","created_at");--> statement-breakpoint
CREATE INDEX "game_role_card_changes_game_idx" ON "game_role_card_changes" USING btree ("game_id","created_at");--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_name_not_blank" CHECK (length(btrim("games"."name")) >= 1);
--> statement-breakpoint
REVOKE ALL ON public.game_role_card_changes, public.game_detail_changes FROM PUBLIC, anon, authenticated, service_role;
--> statement-breakpoint
GRANT SELECT, INSERT ON public.game_role_card_changes, public.game_detail_changes TO service_role;
--> statement-breakpoint
-- History rows: inserted only from the database triggers below (never directly by the app), never updated, and deleted
-- only together with their game in the audited lifecycle "delete".
CREATE FUNCTION public.guard_game_change_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  IF pg_trigger_depth()<2 THEN RAISE EXCEPTION 'GAME_CHANGE_HISTORY_WRITTEN_BY_DATABASE'; END IF;
  NEW.transaction_id := pg_current_xact_id()::text;
  NEW.created_at := clock_timestamp();
  RETURN NEW;
 END IF;
 IF TG_OP='DELETE' AND COALESCE(public.lifecycle_mutation_allowed(OLD.game_id, ARRAY['delete']),false) THEN RETURN OLD; END IF;
 RAISE EXCEPTION 'GAME_CHANGE_HISTORY_IMMUTABLE';
END; $$;
--> statement-breakpoint
CREATE TRIGGER game_role_card_changes_guard BEFORE INSERT OR UPDATE OR DELETE ON public.game_role_card_changes FOR EACH ROW EXECUTE FUNCTION public.guard_game_change_history();
--> statement-breakpoint
CREATE TRIGGER game_detail_changes_guard BEFORE INSERT OR UPDATE OR DELETE ON public.game_detail_changes FOR EACH ROW EXECUTE FUNCTION public.guard_game_change_history();
--> statement-breakpoint
CREATE TRIGGER game_role_card_changes_no_truncate BEFORE TRUNCATE ON public.game_role_card_changes FOR EACH STATEMENT EXECUTE FUNCTION public.guard_game_change_history();
--> statement-breakpoint
CREATE TRIGGER game_detail_changes_no_truncate BEFORE TRUNCATE ON public.game_detail_changes FOR EACH STATEMENT EXECUTE FUNCTION public.guard_game_change_history();
--> statement-breakpoint
-- 0026 rules, unchanged, plus the D-55 exception for active and paused games (see the header).
CREATE OR REPLACE FUNCTION public.guard_role_card() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE target_game uuid; game_status text; i integer; old_ability jsonb; new_ability jsonb; used bigint;
 live_fields text[] := ARRAY['name','description','responsibilities','selected_responsibilities','public_information','private_information',
  'individual_objective','secret_objective','configured_modifiers','ana','vis','neg','ope','ada','abilities','weaknesses','restrictions',
  'secret_reveal_limit','secret_reveal_seconds','revision','updated_by','updated_at'];
BEGIN
 IF TG_TABLE_NAME='game_role_cards' THEN
  target_game := CASE WHEN TG_OP='DELETE' THEN OLD.game_id ELSE NEW.game_id END;
  IF TG_OP='DELETE' AND COALESCE(public.lifecycle_mutation_allowed(target_game, ARRAY['delete']),false) THEN RETURN OLD; END IF;
  SELECT status::text INTO game_status FROM public.games WHERE id=target_game FOR UPDATE;
  IF TG_OP='UPDATE' AND game_status IN ('active','paused') THEN
   -- D-55 exception: only the Master or the Co-Master, and only the fields that can change during the game.
   IF NOT EXISTS (SELECT 1 FROM public.campaign_members m WHERE m.campaign_id=NEW.campaign_id AND m.profile_id=NEW.updated_by AND m.role IN ('master','co_master')) THEN
    RAISE EXCEPTION 'ROLE_CARD_LIVE_ACTOR'; END IF;
   IF (to_jsonb(NEW) - live_fields) IS DISTINCT FROM (to_jsonb(OLD) - live_fields) THEN RAISE EXCEPTION 'ROLE_CARD_LIVE_FIELD_FROZEN'; END IF;
   IF jsonb_array_length(NEW.abilities) <> jsonb_array_length(OLD.abilities) THEN RAISE EXCEPTION 'ROLE_CARD_LIVE_ABILITY_STRUCTURE'; END IF;
   FOR i IN 0 .. jsonb_array_length(NEW.abilities)-1 LOOP
    old_ability := OLD.abilities->i; new_ability := NEW.abilities->i;
    IF old_ability->'type' IS DISTINCT FROM new_ability->'type' THEN RAISE EXCEPTION 'ROLE_CARD_LIVE_ABILITY_STRUCTURE'; END IF;
    IF jsonb_typeof(new_ability->'useLimit')='number' THEN
     -- A limit keeps its scope; an unlimited ability cannot get a limit during the game (that would set a scope).
     IF jsonb_typeof(old_ability->'useLimit') IS DISTINCT FROM 'number' OR old_ability->'useScope' IS DISTINCT FROM new_ability->'useScope' THEN
      RAISE EXCEPTION 'ROLE_CARD_LIVE_ABILITY_STRUCTURE'; END IF;
     -- Not below the uses already spent: "por partida" counts every current use, "por ronda" those of the current period.
     SELECT count(*) INTO used FROM public.card_ability_uses u WHERE u.card_id=OLD.id AND u.ability_index=i AND u.undone_at IS NULL AND u.discarded_at IS NULL
      AND (old_ability->>'useScope' IS DISTINCT FROM 'round' OR u.round_id IN (SELECT r.id FROM public.rounds r WHERE r.game_id=target_game AND r.status IN ('active','paused')));
     IF (new_ability->>'useLimit')::integer < used THEN RAISE EXCEPTION 'ROLE_CARD_LIVE_ABILITY_LIMIT_BELOW_USED'; END IF;
    ELSIF new_ability->'useScope' IS NOT NULL AND jsonb_typeof(new_ability->'useScope')<>'null' THEN RAISE EXCEPTION 'ROLE_CARD_LIVE_ABILITY_STRUCTURE';
    END IF;
   END LOOP;
   IF NEW.secret_reveal_limit IS DISTINCT FROM OLD.secret_reveal_limit THEN
    SELECT count(*) INTO used FROM public.card_secret_reveals r WHERE r.card_id=OLD.id AND r.discarded_at IS NULL;
    IF NEW.secret_reveal_limit IS NULL OR NEW.secret_reveal_limit < used THEN RAISE EXCEPTION 'ROLE_CARD_LIVE_REVEAL_LIMIT_BELOW_USED'; END IF;
   END IF;
  ELSIF game_status IS NULL OR game_status NOT IN ('draft','ready') OR EXISTS (
   SELECT 1 FROM public.game_state_sets WHERE game_id=target_game AND (phase<>'preparation' OR frozen_at IS NOT NULL)
  ) THEN RAISE EXCEPTION 'ROLE_CARD_FROZEN'; END IF;
  IF TG_OP='UPDATE' AND (NEW.game_id,NEW.source_card_id) IS DISTINCT FROM (OLD.game_id,OLD.source_card_id) THEN
   RAISE EXCEPTION 'ROLE_CARD_IDENTITY_IMMUTABLE'; END IF;
 END IF;
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.campaign_id,NEW.created_by,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.campaign_id,OLD.created_by,OLD.created_at) THEN
   RAISE EXCEPTION 'ROLE_CARD_IDENTITY_IMMUTABLE'; END IF;
  IF NEW.revision <> OLD.revision+1 THEN RAISE EXCEPTION 'ROLE_CARD_REVISION_REQUIRED'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END; $$;
--> statement-breakpoint
-- One history row per changed field of a card of an active or paused game (the guard above already accepted it).
CREATE FUNCTION public.record_game_role_card_change() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE field text; old_row jsonb := to_jsonb(OLD); new_row jsonb := to_jsonb(NEW);
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.games g WHERE g.id=NEW.game_id AND g.status::text IN ('active','paused')) THEN RETURN NULL; END IF;
 FOREACH field IN ARRAY ARRAY['name','description','responsibilities','selected_responsibilities','public_information','private_information',
  'individual_objective','secret_objective','configured_modifiers','ana','vis','neg','ope','ada','abilities','weaknesses','restrictions',
  'secret_reveal_limit','secret_reveal_seconds'] LOOP
  IF old_row->field IS DISTINCT FROM new_row->field THEN
   INSERT INTO public.game_role_card_changes(game_id,campaign_id,card_id,actor_id,field,before,after)
   VALUES (NEW.game_id,NEW.campaign_id,NEW.id,NEW.updated_by,field,old_row->field,new_row->field);
  END IF;
 END LOOP;
 RETURN NULL;
END; $$;
--> statement-breakpoint
CREATE TRIGGER game_role_cards_record_changes AFTER UPDATE ON public.game_role_cards FOR EACH ROW EXECUTE FUNCTION public.record_game_role_card_change();
--> statement-breakpoint
-- D-59: a change of a game's name or description, in any state, needs the actor declared for the transaction
-- (nexus.detail_actor), who must be the Master or the Co-Master of the campaign; one history row per changed field.
CREATE FUNCTION public.record_game_detail_change() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE actor uuid;
BEGIN
 IF NEW.name IS NOT DISTINCT FROM OLD.name AND NEW.description IS NOT DISTINCT FROM OLD.description THEN RETURN NULL; END IF;
 actor := NULLIF(current_setting('nexus.detail_actor', true), '')::uuid;
 IF actor IS NULL OR NOT EXISTS (SELECT 1 FROM public.campaign_members m WHERE m.campaign_id=NEW.campaign_id AND m.profile_id=actor AND m.role IN ('master','co_master')) THEN
  RAISE EXCEPTION 'GAME_DETAIL_ACTOR_REQUIRED'; END IF;
 IF NEW.name IS DISTINCT FROM OLD.name THEN
  INSERT INTO public.game_detail_changes(game_id,campaign_id,actor_id,field,before,after) VALUES (NEW.id,NEW.campaign_id,actor,'name',OLD.name,NEW.name);
 END IF;
 IF NEW.description IS DISTINCT FROM OLD.description THEN
  INSERT INTO public.game_detail_changes(game_id,campaign_id,actor_id,field,before,after) VALUES (NEW.id,NEW.campaign_id,actor,'description',OLD.description,NEW.description);
 END IF;
 RETURN NULL;
END; $$;
--> statement-breakpoint
CREATE TRIGGER games_record_detail_changes AFTER UPDATE OF name, description ON public.games FOR EACH ROW EXECUTE FUNCTION public.record_game_detail_change();
--> statement-breakpoint
-- 0037 rules, unchanged, except: "delete" only for a game that never started, and no "reset" in evaluation (D-58).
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

  -- #155: a game that was ever played is never deleted (it can be reset), and a game pending evaluation is not reset.
  IF NEW.operation='delete' AND EXISTS(SELECT 1 FROM public.games g WHERE g.id=NEW.game_id AND (g.status::text NOT IN ('draft','ready') OR g.started_at IS NOT NULL
    OR EXISTS(SELECT 1 FROM public.game_lifecycle_changes c WHERE c.game_id=g.id AND c.operation='reset'))) THEN RAISE EXCEPTION 'GAME_DELETE_AFTER_START'; END IF;
  IF NEW.operation='reset' AND EXISTS(SELECT 1 FROM public.games g WHERE g.id=NEW.game_id AND g.status::text='evaluation') THEN RAISE EXCEPTION 'GAME_RESET_IN_EVALUATION'; END IF;

  IF NEW.operation IN ('reset','delete') AND NOT EXISTS(
   SELECT 1 FROM public.games g JOIN public.campaign_members m ON m.campaign_id=g.campaign_id
   WHERE g.id=NEW.game_id AND g.campaign_id=NEW.campaign_id AND m.profile_id=NEW.actor_id AND m.role='master'
    AND ((NEW.operation='delete' AND g.status IN ('draft','ready')) OR (NEW.operation='reset' AND g.status IN ('draft','ready','active','paused')))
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
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.guard_game_change_history(), public.record_game_role_card_change(), public.record_game_detail_change() FROM PUBLIC, anon, authenticated;
