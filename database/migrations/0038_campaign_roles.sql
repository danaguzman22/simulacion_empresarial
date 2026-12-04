-- 0038 (#9): Co-Master and Observer. The Master adds or removes Co-Masters and Observers of a campaign (D-25 and D-48
-- were already checked by the database: guard_institutional_simulation_permission and guard_campaign_staff_not_member).
-- 1. ADDS campaign_role_changes: who added or removed whom, and when. The app writes it in the same transaction as the
--    change; the guard accepts a row only when it is true, and nobody can edit or delete it. The record is also
--    REQUIRED: a deferred check refuses any Co-Master or Observer added, removed or changed without its row.
-- 2. The Master of a campaign cannot be removed or demoted (DELETE, or UPDATE of its role, person or campaign).
-- 3. The Co-Master does everything the Master does except giving permissions and the danger zone (reset, delete):
--    REPLACES four functions with their current definitions word for word, except that where they accepted only
--    'master' they now accept 'master' or 'co_master' (and the error says so):
--    guard_game_goal (goals), guard_game_situation (situations), guard_rule_configuration (rules, in preparation and
--    during play) and game_assignment_candidates (who can be added to the teams).
--    Reset and delete stay Master-only (guard_game_lifecycle_change, lifecycle_mutation_allowed: not touched).
-- No existing row changes.
CREATE TABLE public.campaign_role_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  campaign_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  profile_id uuid NOT NULL,
  role text NOT NULL,
  operation text NOT NULL,
  transaction_id text NOT NULL DEFAULT pg_current_xact_id()::text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT campaign_role_changes_role_valid CHECK (role IN ('co_master','observer')),
  CONSTRAINT campaign_role_changes_operation_valid CHECK (operation IN ('add','remove'))
);
--> statement-breakpoint
ALTER TABLE public.campaign_role_changes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE public.campaign_role_changes ADD CONSTRAINT campaign_role_changes_campaign_fk FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE public.campaign_role_changes ADD CONSTRAINT campaign_role_changes_actor_fk FOREIGN KEY (actor_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE public.campaign_role_changes ADD CONSTRAINT campaign_role_changes_profile_fk FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;
--> statement-breakpoint
CREATE INDEX campaign_role_changes_campaign_idx ON public.campaign_role_changes USING btree (campaign_id, created_at);
--> statement-breakpoint
REVOKE ALL ON public.campaign_role_changes FROM PUBLIC, anon, authenticated, service_role;
--> statement-breakpoint
GRANT SELECT, INSERT ON public.campaign_role_changes TO service_role;
--> statement-breakpoint
-- A record is accepted only when it is true:
-- - the actor is the Master of the campaign (only the Master gives or takes these roles);
-- - 'add': the person has exactly that role in the campaign, given in this same transaction (row xmin);
-- - 'remove': the person no longer has that role in the campaign (the row was deleted, or its role changed), and had
--   it: the last record for that person and role is an 'add'.
-- It cannot be updated or deleted.
CREATE FUNCTION public.guard_campaign_role_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'Campaign role history is immutable'; END IF;
  PERFORM 1 FROM public.campaigns WHERE id=NEW.campaign_id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM public.campaign_members m WHERE m.campaign_id=NEW.campaign_id AND m.profile_id=NEW.actor_id AND m.role='master') THEN
    RAISE EXCEPTION 'CAMPAIGN_ROLE_CHANGE_REQUIRES_MASTER';
  END IF;
  IF NEW.operation='add' AND NOT EXISTS (SELECT 1 FROM public.campaign_members m WHERE m.campaign_id=NEW.campaign_id
     AND m.profile_id=NEW.profile_id AND m.role::text=NEW.role AND m.xmin=pg_current_xact_id()::xid) THEN
    RAISE EXCEPTION 'CAMPAIGN_ROLE_CHANGE_INVALID';
  END IF;
  IF NEW.operation='remove' AND (EXISTS (SELECT 1 FROM public.campaign_members m WHERE m.campaign_id=NEW.campaign_id AND m.profile_id=NEW.profile_id AND m.role::text=NEW.role)
     OR (SELECT c.operation FROM public.campaign_role_changes c WHERE c.campaign_id=NEW.campaign_id AND c.profile_id=NEW.profile_id AND c.role=NEW.role
         ORDER BY c.created_at DESC, c.id DESC LIMIT 1) IS DISTINCT FROM 'add') THEN
    RAISE EXCEPTION 'CAMPAIGN_ROLE_CHANGE_INVALID';
  END IF;
  NEW.transaction_id := pg_current_xact_id()::text;
  NEW.created_at := clock_timestamp();
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER campaign_role_changes_guard BEFORE INSERT OR UPDATE OR DELETE ON public.campaign_role_changes
FOR EACH ROW EXECUTE FUNCTION public.guard_campaign_role_change();
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.guard_campaign_role_change() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
-- The record is mandatory (checked at COMMIT, like 0033): every Co-Master or Observer that is added, removed, or
-- whose role, person or campaign changes needs, in the same transaction, its row in campaign_role_changes:
-- 'add' for the role it gets, 'remove' for the role it loses. A row removed because its campaign or its person was
-- deleted (ON DELETE CASCADE) needs none.
CREATE FUNCTION public.check_campaign_role_change_recorded() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP IN ('UPDATE','DELETE') AND OLD.role::text IN ('co_master','observer')
     AND (TG_OP='DELETE' OR ROW(NEW.campaign_id,NEW.profile_id,NEW.role) IS DISTINCT FROM ROW(OLD.campaign_id,OLD.profile_id,OLD.role))
     AND EXISTS (SELECT 1 FROM public.campaigns WHERE id=OLD.campaign_id)
     AND EXISTS (SELECT 1 FROM public.profiles WHERE id=OLD.profile_id)
     AND NOT EXISTS (SELECT 1 FROM public.campaign_role_changes c WHERE c.campaign_id=OLD.campaign_id AND c.profile_id=OLD.profile_id
       AND c.role=OLD.role::text AND c.operation='remove' AND c.transaction_id=pg_current_xact_id()::text) THEN
    RAISE EXCEPTION 'CAMPAIGN_ROLE_CHANGE_NOT_RECORDED';
  END IF;
  IF TG_OP IN ('INSERT','UPDATE') AND NEW.role::text IN ('co_master','observer')
     AND (TG_OP='INSERT' OR ROW(NEW.campaign_id,NEW.profile_id,NEW.role) IS DISTINCT FROM ROW(OLD.campaign_id,OLD.profile_id,OLD.role))
     AND NOT EXISTS (SELECT 1 FROM public.campaign_role_changes c WHERE c.campaign_id=NEW.campaign_id AND c.profile_id=NEW.profile_id
       AND c.role=NEW.role::text AND c.operation='add' AND c.transaction_id=pg_current_xact_id()::text) THEN
    RAISE EXCEPTION 'CAMPAIGN_ROLE_CHANGE_NOT_RECORDED';
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER campaign_members_role_change_recorded AFTER INSERT OR UPDATE OR DELETE ON public.campaign_members
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.check_campaign_role_change_recorded();
--> statement-breakpoint
-- The Master stays: its row cannot be deleted, nor its role, person or campaign changed. Only when the campaign or
-- the person itself is deleted (ON DELETE CASCADE) does the row go with them.
CREATE FUNCTION public.guard_campaign_master() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.role::text <> 'master' THEN
    IF TG_OP='DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP='DELETE' THEN
    IF NOT EXISTS (SELECT 1 FROM public.campaigns WHERE id=OLD.campaign_id) OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=OLD.profile_id) THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'CAMPAIGN_MASTER_CANNOT_BE_REMOVED';
  END IF;
  IF ROW(NEW.campaign_id,NEW.profile_id,NEW.role) IS DISTINCT FROM ROW(OLD.campaign_id,OLD.profile_id,OLD.role) THEN
    RAISE EXCEPTION 'CAMPAIGN_MASTER_CANNOT_BE_REMOVED';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER campaign_members_master_guard BEFORE UPDATE OR DELETE ON public.campaign_members
FOR EACH ROW EXECUTE FUNCTION public.guard_campaign_master();
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.check_campaign_role_change_recorded(), public.guard_campaign_master() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_game_goal()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE g public.games; k public.kpi_definitions; r public.rounds; actor uuid; target_game uuid; reset_allowed boolean;
BEGIN
 target_game:=CASE WHEN TG_OP='DELETE' THEN OLD.game_id ELSE NEW.game_id END;
 SELECT * INTO g FROM public.games WHERE id=target_game FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Game not found'; END IF;
 IF TG_OP='DELETE' AND public.lifecycle_mutation_allowed(g.id,ARRAY['delete']) THEN RETURN OLD; END IF;
 reset_allowed:=public.lifecycle_mutation_allowed(g.id,ARRAY['reset']);
 IF TG_OP='UPDATE' AND reset_allowed THEN
  IF (to_jsonb(NEW)-ARRAY['fulfilled','evaluated_by','evaluated_at','observation','suggested_fulfilled','created_during_round_id','revision','updated_at','updated_by']) IS DISTINCT FROM
     (to_jsonb(OLD)-ARRAY['fulfilled','evaluated_by','evaluated_at','observation','suggested_fulfilled','created_during_round_id','revision','updated_at','updated_by']) OR NEW.fulfilled IS NOT NULL OR NEW.created_during_round_id IS NOT NULL THEN RAISE EXCEPTION 'Invalid goal reset'; END IF;
  NEW.revision:=OLD.revision+1; NEW.updated_at:=clock_timestamp(); RETURN NEW;
 END IF;
 actor:=NULLIF(current_setting('nexus.goal_actor',true),'')::uuid;
 IF actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.campaign_members WHERE campaign_id=g.campaign_id AND profile_id=actor AND role IN ('master','co_master')) THEN RAISE EXCEPTION 'Only campaign Master or Co-Master may change goals'; END IF;
 IF g.status='completed' THEN RAISE EXCEPTION 'Completed goals are historical'; END IF;
 IF EXISTS(SELECT 1 FROM public.game_results WHERE game_id=g.id) THEN RAISE EXCEPTION 'Goals cannot change after result storage'; END IF;
 IF TG_OP='UPDATE' THEN
  IF ROW(NEW.id,NEW.game_id,NEW.campaign_id,NEW.created_by,NEW.created_at,NEW.created_during_round_id,NEW.created_round_sequence,NEW.created_period_label) IS DISTINCT FROM ROW(OLD.id,OLD.game_id,OLD.campaign_id,OLD.created_by,OLD.created_at,OLD.created_during_round_id,OLD.created_round_sequence,OLD.created_period_label) THEN RAISE EXCEPTION 'Goal identity is immutable'; END IF;
  IF NEW.revision<>OLD.revision+1 THEN RAISE EXCEPTION 'Invalid goal revision'; END IF;
 END IF;
 IF g.status='evaluation' THEN
  IF TG_OP<>'UPDATE' THEN RAISE EXCEPTION 'Only evaluation is allowed'; END IF;
  IF ROW(NEW.title,NEW.description,NEW.goal_type,NEW.kpi_definition_id,NEW.operator,NEW.numeric_target,NEW.ordinal_target_key) IS DISTINCT FROM ROW(OLD.title,OLD.description,OLD.goal_type,OLD.kpi_definition_id,OLD.operator,OLD.numeric_target,OLD.ordinal_target_key) THEN RAISE EXCEPTION 'Goal definition is locked'; END IF;
  IF NEW.fulfilled IS NULL THEN RAISE EXCEPTION 'An evaluation is required'; END IF;
  NEW.evaluated_by:=actor; NEW.evaluated_at:=clock_timestamp(); NEW.suggested_fulfilled:=public.goal_suggestion(NEW);
 ELSE
  IF g.status IN ('draft','ready') THEN
   IF EXISTS(SELECT 1 FROM public.game_state_sets WHERE game_id=g.id AND (phase<>'preparation' OR frozen_at IS NOT NULL)) OR (TG_OP<>'INSERT' AND OLD.created_round_sequence IS NOT NULL) THEN RAISE EXCEPTION 'Goal definition is locked'; END IF;
   IF TG_OP='INSERT' THEN NEW.created_during_round_id:=NULL; NEW.created_round_sequence:=NULL; NEW.created_period_label:=NULL; END IF;
  ELSIF g.status IN ('active','paused') AND TG_OP='INSERT' THEN
   SELECT * INTO r FROM public.rounds WHERE game_id=g.id AND (status='paused' OR (status='active' AND ends_at>clock_timestamp())) FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'A current active or paused round is required'; END IF;
   NEW.created_during_round_id:=r.id; NEW.created_round_sequence:=r.sequence; NEW.created_period_label:=coalesce(g.period_label,'Ronda');
  ELSE RAISE EXCEPTION 'Goal definition cannot change in this game status'; END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  IF NEW.fulfilled IS NOT NULL OR NEW.evaluated_at IS NOT NULL OR NEW.evaluated_by IS NOT NULL OR NEW.suggested_fulfilled IS NOT NULL OR NEW.observation IS NOT NULL THEN RAISE EXCEPTION 'Evaluate only during evaluation'; END IF;
 END IF;
 IF NEW.campaign_id<>g.campaign_id THEN RAISE EXCEPTION 'Goal campaign mismatch'; END IF;
 IF NEW.goal_type='kpi' THEN
  SELECT * INTO k FROM public.kpi_definitions WHERE id=NEW.kpi_definition_id FOR SHARE;
  IF NOT FOUND OR k.campaign_id<>g.campaign_id OR (k.value_type='numeric' AND (NEW.numeric_target IS NULL OR NEW.ordinal_target_key IS NOT NULL)) OR (k.value_type='ordinal' AND (NEW.numeric_target IS NOT NULL OR NEW.ordinal_target_key IS NULL)) THEN RAISE EXCEPTION 'Goal target type or campaign mismatch'; END IF;
 END IF;
 IF TG_OP='INSERT' THEN NEW.created_by:=actor; NEW.created_at:=clock_timestamp(); NEW.revision:=1; END IF;
 NEW.updated_by:=actor; NEW.updated_at:=clock_timestamp(); RETURN NEW;
END; $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_game_situation()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE st public.game_state_sets%ROWTYPE; r public.rounds%ROWTYPE;
BEGIN
 IF TG_OP='DELETE' AND public.lifecycle_mutation_allowed(OLD.game_id,ARRAY['reset','delete']) THEN RETURN OLD; END IF;
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Published situations are immutable'; END IF;
 PERFORM 1 FROM public.campaigns WHERE id=NEW.campaign_id FOR UPDATE;
 PERFORM 1 FROM public.games WHERE id=NEW.game_id AND campaign_id=NEW.campaign_id AND status IN ('active','paused') FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Situation requires an active or paused game'; END IF;
 PERFORM 1 FROM public.campaign_members WHERE campaign_id=NEW.campaign_id AND profile_id=NEW.actor_id AND role IN ('master','co_master') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Only Master or Co-Master can publish situations'; END IF;
 SELECT * INTO st FROM public.game_state_sets WHERE id=NEW.state_set_id AND game_id=NEW.game_id AND campaign_id=NEW.campaign_id FOR UPDATE;
 IF NOT FOUND OR st.phase<>'current' OR st.frozen_at IS NOT NULL OR st.revision<>NEW.previous_revision THEN RAISE EXCEPTION 'Stale or invalid situation current state'; END IF;
 SELECT * INTO r FROM public.rounds WHERE id=NEW.round_id AND game_id=NEW.game_id AND campaign_id=NEW.campaign_id FOR UPDATE;
 IF NOT FOUND OR r.status NOT IN ('active','paused') OR (r.status='active' AND (r.ends_at IS NULL OR r.ends_at<=clock_timestamp())) THEN RAISE EXCEPTION 'Situation requires the current unexpired round'; END IF;
 NEW.transaction_id:=pg_current_xact_id()::text; NEW.published_at:=clock_timestamp(); RETURN NEW;
END; $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_rule_configuration()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE gid uuid; cid uuid; actor uuid; r public.game_rules%ROWTYPE; k public.kpi_definitions%ROWTYPE;
BEGIN
 gid:=CASE WHEN TG_OP='DELETE' THEN OLD.game_id ELSE NEW.game_id END;
 cid:=CASE WHEN TG_OP='DELETE' THEN OLD.campaign_id ELSE NEW.campaign_id END;
 IF TG_OP='DELETE' AND public.lifecycle_mutation_allowed(gid,ARRAY['delete']) THEN RETURN OLD; END IF;
 -- Reset restores configuration without making a new runtime edit.
 IF TG_OP='UPDATE' AND public.lifecycle_mutation_allowed(gid,ARRAY['reset']) THEN
  SELECT c.actor_id INTO actor FROM public.game_lifecycle_changes c WHERE c.game_id=gid
   AND c.operation='reset' AND c.transaction_id=pg_current_xact_id()::text;
  IF TG_TABLE_NAME='game_rules' THEN
   IF (to_jsonb(NEW)-ARRAY['revision','updated_by','updated_at']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['revision','updated_by','updated_at'])
    OR NEW.revision<>OLD.revision+1 OR NEW.updated_by IS DISTINCT FROM actor THEN RAISE EXCEPTION 'Invalid rule reset revision'; END IF;
   NEW.updated_at:=clock_timestamp();
  ELSE
   IF (to_jsonb(NEW)-'amount') IS DISTINCT FROM (to_jsonb(OLD)-'amount') OR NEW.amount IS DISTINCT FROM (
    SELECT c.before_amount FROM public.game_rule_changes c WHERE c.effect_id=OLD.id AND c.game_id=gid AND c.discarded_by_reset_id IS NULL ORDER BY c.revision LIMIT 1)
   THEN RAISE EXCEPTION 'Reset must restore the pre-Start rule amount'; END IF;
  END IF;
  RETURN NEW;
 END IF;

 actor:=nullif(current_setting('nexus.rule_actor',true),'')::uuid;
 PERFORM 1 FROM public.campaigns WHERE id=cid FOR UPDATE;
 -- Runtime editing is deliberately limited to amounts, under the same campaign/game locks as close.
 PERFORM 1 FROM public.games WHERE id=gid AND campaign_id=cid FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.games WHERE id=gid AND status IN ('active','paused')) THEN
  IF EXISTS(SELECT 1 FROM public.rounds WHERE game_id=gid AND status='active' AND ends_at<=clock_timestamp()) THEN
   RAISE EXCEPTION 'RULE_EDIT_ROUND_EXPIRED';
  END IF;
  PERFORM 1 FROM public.campaign_members WHERE campaign_id=cid AND profile_id=actor AND role IN ('master','co_master') FOR SHARE;
  IF NOT FOUND OR TG_OP<>'UPDATE' THEN RAISE EXCEPTION 'Only Master or Co-Master may update existing runtime effects'; END IF;
  IF length(trim(coalesce(current_setting('nexus.rule_reason',true),''))) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Runtime rule edit requires a reason'; END IF;
  IF TG_TABLE_NAME='game_rules' THEN
   IF (to_jsonb(NEW)-ARRAY['revision','updated_by','updated_at']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['revision','updated_by','updated_at'])
     OR NEW.revision<>OLD.revision+1 OR NEW.updated_by IS DISTINCT FROM actor THEN RAISE EXCEPTION 'Runtime rule structure/revision is immutable'; END IF;
   NEW.updated_at:=clock_timestamp();
  ELSE
   IF (to_jsonb(NEW)-'amount') IS DISTINCT FROM (to_jsonb(OLD)-'amount') THEN RAISE EXCEPTION 'Only the amount may change during runtime'; END IF;
   IF NOT EXISTS(SELECT 1 FROM public.game_rules WHERE id=NEW.rule_id AND updated_by=actor
     AND xmin::text::bigint=mod(pg_current_xact_id()::text::numeric,4294967296)::bigint) THEN RAISE EXCEPTION 'Effect update requires a rule revision in the same transaction'; END IF;
   SELECT * INTO k FROM public.kpi_definitions WHERE id=NEW.kpi_definition_id AND campaign_id=cid;
   IF NOT FOUND OR k.value_type<>'numeric' OR NEW.amount<>round(NEW.amount,k.precision) THEN RAISE EXCEPTION 'Invalid numeric rule effect'; END IF;
  END IF;
  RETURN NEW;
 END IF;

 PERFORM 1 FROM public.games g JOIN public.game_state_sets s ON s.game_id=g.id AND s.phase='preparation'
 WHERE g.id=gid AND g.campaign_id=cid AND g.status IN ('draft','ready') AND s.frozen_at IS NULL FOR UPDATE OF g,s;
 IF NOT FOUND THEN RAISE EXCEPTION 'Rules are editable only in preparation'; END IF;
 PERFORM 1 FROM public.campaign_members WHERE campaign_id=cid AND profile_id=actor AND role IN ('master','co_master') FOR SHARE;
 IF NOT FOUND THEN
  -- Co-Master may use the existing successor flow, but only copy exact definitions.
  SELECT source.* INTO r FROM public.game_rules source JOIN public.game_lifecycle_changes c ON c.details->>'previousGameId'=source.game_id::text
   JOIN public.campaign_members m ON m.campaign_id=cid AND m.profile_id=actor AND m.role='co_master'
   WHERE source.id=nullif(current_setting('nexus.rule_copy_id',true),'')::uuid AND source.campaign_id=cid
   AND c.game_id=gid AND c.actor_id=actor AND c.operation='create_from_previous' AND c.transaction_id=pg_current_xact_id()::text;
  IF NOT FOUND OR TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Only Master or Co-Master configures rules'; END IF;
  IF TG_TABLE_NAME='game_rules' THEN
   IF ROW(NEW.name,NEW.description,NEW.trigger_type,NEW.enabled,NEW.position,NEW.visibility,NEW.display_message) IS DISTINCT FROM ROW(r.name,r.description,r.trigger_type,r.enabled,r.position,r.visibility,r.display_message) THEN RAISE EXCEPTION 'Successor must copy exact rules'; END IF;
  ELSE
   IF NOT EXISTS(SELECT 1 FROM public.game_rule_effects WHERE rule_id=r.id AND kpi_definition_id=NEW.kpi_definition_id AND amount=NEW.amount AND effect_type=NEW.effect_type) THEN RAISE EXCEPTION 'Successor must copy exact effects'; END IF;
  END IF;
 END IF;
 IF TG_OP='UPDATE' AND ROW(NEW.id,NEW.game_id,NEW.campaign_id) IS DISTINCT FROM ROW(OLD.id,OLD.game_id,OLD.campaign_id) THEN RAISE EXCEPTION 'Rule identity is immutable'; END IF;
 IF TG_TABLE_NAME='game_rules' AND TG_OP<>'DELETE' THEN
  IF NEW.updated_by<>actor OR (TG_OP='INSERT' AND (NEW.created_by<>actor OR NEW.revision<>0)) THEN RAISE EXCEPTION 'Invalid rule author/revision'; END IF;
  IF TG_OP='UPDATE' AND (NEW.created_by<>OLD.created_by OR NEW.created_at<>OLD.created_at OR NEW.revision<>OLD.revision+1) THEN RAISE EXCEPTION 'Stale rule revision'; END IF;
  NEW.updated_at:=clock_timestamp();
 ELSIF TG_TABLE_NAME='game_rule_effects' AND TG_OP<>'DELETE' THEN
  SELECT * INTO k FROM public.kpi_definitions WHERE id=NEW.kpi_definition_id AND campaign_id=cid;
  IF NOT FOUND OR k.value_type<>'numeric' OR NEW.amount<>round(NEW.amount,k.precision) THEN RAISE EXCEPTION 'Invalid numeric rule effect'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END; $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.game_assignment_candidates(target_game uuid, actor uuid)
 RETURNS TABLE(profile_id uuid, display_name text, email text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT p.id, p.display_name, u.email::text
  FROM public.games g
  JOIN public.campaigns c ON c.id = g.campaign_id
  JOIN public.companies co ON co.id = c.company_id
  JOIN public.institution_members m ON m.institution_id = co.institution_id AND m.status = 'active'
  JOIN public.profiles p ON p.id = m.profile_id
  JOIN auth.users u ON u.id = p.id
  WHERE g.id = target_game
    AND g.status::text IN ('draft', 'ready', 'active', 'paused')
    AND EXISTS (SELECT 1 FROM public.campaign_members cm WHERE cm.campaign_id = g.campaign_id AND cm.profile_id = actor AND cm.role IN ('master', 'co_master'))
    AND EXISTS (SELECT 1 FROM public.institution_members am WHERE am.institution_id = co.institution_id AND am.profile_id = actor AND am.status = 'active')
    AND NOT EXISTS (SELECT 1 FROM public.game_card_assignments a WHERE a.game_id = g.id AND a.profile_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM public.campaign_members staff WHERE staff.campaign_id = g.campaign_id AND staff.profile_id = p.id)
  ORDER BY p.display_name, u.email
  LIMIT 1000
$function$;
