-- 0039 (#23): abilities can be used during the game, with a quota shared by the whole department (D-06), like the
-- secret reveals (0031). ADDS the table card_ability_uses and its guard. No existing row changes; cards are not
-- touched (their abilities stay in game_role_cards.abilities, which cannot change once the game started).
CREATE TABLE "card_ability_uses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"operation_id" uuid NOT NULL,
	"game_id" uuid NOT NULL,
	"campaign_id" uuid NOT NULL,
	"card_id" uuid NOT NULL,
	"ability_index" integer NOT NULL,
	"ability_name" text NOT NULL,
	"use_scope" text,
	"round_id" uuid NOT NULL,
	"round_sequence" integer NOT NULL,
	"period_label" text NOT NULL,
	"actor_id" uuid NOT NULL,
	"used_at" timestamp with time zone DEFAULT now() NOT NULL,
	"undone_at" timestamp with time zone,
	"undone_by" uuid,
	"discarded_at" timestamp with time zone,
	"transaction_id" text DEFAULT pg_current_xact_id()::text NOT NULL,
	CONSTRAINT "card_ability_uses_index_valid" CHECK ("card_ability_uses"."ability_index" >= 0),
	CONSTRAINT "card_ability_uses_undo_valid" CHECK (("card_ability_uses"."undone_at" is null) = ("card_ability_uses"."undone_by" is null))
);
--> statement-breakpoint
ALTER TABLE "card_ability_uses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "card_ability_uses" ADD CONSTRAINT "card_ability_uses_actor_id_profiles_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "card_ability_uses" ADD CONSTRAINT "card_ability_uses_undone_by_profiles_id_fk" FOREIGN KEY ("undone_by") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "card_ability_uses" ADD CONSTRAINT "card_ability_uses_card_fk" FOREIGN KEY ("card_id","game_id","campaign_id") REFERENCES "public"."game_role_cards"("id","game_id","campaign_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "card_ability_uses_operation_unique" ON "card_ability_uses" USING btree ("operation_id");--> statement-breakpoint
CREATE INDEX "card_ability_uses_card_current_idx" ON "card_ability_uses" USING btree ("card_id","ability_index") WHERE "card_ability_uses"."undone_at" is null and "card_ability_uses"."discarded_at" is null;--> statement-breakpoint
CREATE INDEX "card_ability_uses_game_idx" ON "card_ability_uses" USING btree ("game_id","used_at");
--> statement-breakpoint
-- A use is accepted only when it is true and within the quota:
-- - the actor is assigned to that card in this game and is an active member of the institution;
-- - the game is running (same rule as the secret reveals: active, not past the end) and NEW.round_id is the current,
--   unexpired active period;
-- - the ability exists on the card and is not passive ("Siempre activa");
-- - with a use limit: "por partida" (useScope 'game' or none) counts every use of that ability in the game, "por ronda"
--   ('round') only the uses in this period. Undone or discarded uses do not count. Without a limit, it can be used freely.
-- The database fills the snapshot (ability name and scope, period number and label) and the time; the card row is
-- locked, so two members of the department cannot spend the last use at the same time.
-- UPDATE: only undo (Master or Co-Master of the campaign, game active or paused, once), or the audited Reset discarding
-- them. DELETE: only the audited game deletion.
CREATE FUNCTION public.guard_card_ability_use() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE target_game uuid; target_campaign uuid; institution uuid; c public.game_role_cards%ROWTYPE; g public.games%ROWTYPE;
 r public.rounds%ROWTYPE; ability jsonb; use_limit integer; scope text; used bigint;
BEGIN
 target_game := CASE WHEN TG_OP='DELETE' THEN OLD.game_id ELSE NEW.game_id END;
 IF TG_OP='DELETE' THEN
  IF coalesce(public.lifecycle_mutation_allowed(target_game,ARRAY['delete']),false) THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'Ability use history is immutable';
 END IF;
 IF TG_OP='UPDATE' THEN
  IF (to_jsonb(NEW)-ARRAY['undone_at','undone_by','discarded_at']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['undone_at','undone_by','discarded_at']) THEN
   RAISE EXCEPTION 'Ability use identity is immutable';
  END IF;
  -- Reset discards the uses of the game (they stay as history).
  IF coalesce(public.lifecycle_mutation_allowed(target_game,ARRAY['reset']),false) THEN
   IF OLD.discarded_at IS NOT NULL OR NEW.discarded_at IS NULL OR ROW(NEW.undone_at,NEW.undone_by) IS DISTINCT FROM ROW(OLD.undone_at,OLD.undone_by) THEN
    RAISE EXCEPTION 'Only audited Reset can discard ability uses';
   END IF;
   NEW.discarded_at := clock_timestamp(); RETURN NEW;
  END IF;
  -- Undo: once, by the Master or a Co-Master, while the game is active or paused.
  IF OLD.undone_at IS NOT NULL OR OLD.discarded_at IS NOT NULL OR NEW.discarded_at IS NOT NULL OR NEW.undone_by IS NULL THEN
   RAISE EXCEPTION 'ABILITY_USE_UNDO_INVALID';
  END IF;
  PERFORM 1 FROM public.campaigns WHERE id=OLD.campaign_id FOR UPDATE;
  PERFORM 1 FROM public.games WHERE id=OLD.game_id AND status IN ('active','paused') FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ABILITY_USE_UNDO_INVALID'; END IF;
  PERFORM 1 FROM public.campaign_members WHERE campaign_id=OLD.campaign_id AND profile_id=NEW.undone_by AND role IN ('master','co_master') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ABILITY_USE_UNDO_REQUIRES_MASTER'; END IF;
  NEW.undone_at := clock_timestamp(); RETURN NEW;
 END IF;

 SELECT campaign_id INTO target_campaign FROM public.games WHERE id=target_game;
 PERFORM 1 FROM public.campaigns WHERE id=target_campaign FOR UPDATE;
 SELECT * INTO g FROM public.games WHERE id=target_game FOR UPDATE;
 SELECT co.institution_id INTO institution FROM public.companies co JOIN public.campaigns ca ON ca.company_id=co.id WHERE ca.id=target_campaign FOR SHARE OF co;
 IF institution IS NOT NULL THEN
  PERFORM 1 FROM public.institution_members WHERE institution_id=institution AND profile_id=NEW.actor_id AND status='active' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Institutional membership required'; END IF;
 END IF;
 PERFORM 1 FROM public.game_card_assignments WHERE game_id=target_game AND campaign_id=target_campaign AND card_id=NEW.card_id AND profile_id=NEW.actor_id FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Current card assignment required'; END IF;
 SELECT * INTO c FROM public.game_role_cards WHERE id=NEW.card_id AND game_id=target_game AND campaign_id=target_campaign FOR UPDATE;
 IF NOT FOUND OR NEW.campaign_id IS DISTINCT FROM target_campaign OR NEW.undone_at IS NOT NULL OR NEW.undone_by IS NOT NULL OR NEW.discarded_at IS NOT NULL THEN
  RAISE EXCEPTION 'Invalid ability use identity';
 END IF;
 IF NOT public.secret_reveal_execution_open(target_game) THEN RAISE EXCEPTION 'ABILITY_USE_GAME_NOT_RUNNING'; END IF;
 SELECT * INTO r FROM public.rounds WHERE id=NEW.round_id AND game_id=target_game AND campaign_id=target_campaign AND status='active' AND ends_at>clock_timestamp() FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'ABILITY_USE_REQUIRES_CURRENT_PERIOD'; END IF;
 ability := c.abilities->NEW.ability_index;
 IF ability IS NULL OR jsonb_typeof(ability)<>'object' THEN RAISE EXCEPTION 'ABILITY_NOT_FOUND'; END IF;
 IF ability->>'type'='passive' THEN RAISE EXCEPTION 'ABILITY_IS_PASSIVE'; END IF;
 use_limit := CASE WHEN jsonb_typeof(ability->'useLimit')='number' THEN (ability->>'useLimit')::integer END;
 scope := CASE WHEN ability->>'useScope'='round' THEN 'round' ELSE 'game' END;
 IF use_limit IS NOT NULL THEN
  SELECT count(*) INTO used FROM public.card_ability_uses u WHERE u.card_id=c.id AND u.ability_index=NEW.ability_index
   AND u.undone_at IS NULL AND u.discarded_at IS NULL AND (scope='game' OR u.round_id=r.id);
  IF used>=use_limit THEN RAISE EXCEPTION 'ABILITY_QUOTA_EXHAUSTED'; END IF;
 END IF;
 NEW.ability_name := ability->>'name';
 NEW.use_scope := CASE WHEN use_limit IS NULL THEN NULL ELSE scope END;
 NEW.round_sequence := r.sequence;
 NEW.period_label := coalesce(nullif(btrim(g.period_label),''),'Ronda');
 NEW.used_at := clock_timestamp();
 NEW.transaction_id := pg_current_xact_id()::text;
 RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER card_ability_uses_guard BEFORE INSERT OR UPDATE OR DELETE ON public.card_ability_uses FOR EACH ROW EXECUTE FUNCTION public.guard_card_ability_use();
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.guard_card_ability_use() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
REVOKE ALL ON public.card_ability_uses FROM PUBLIC, anon, authenticated, service_role;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON public.card_ability_uses TO service_role;
