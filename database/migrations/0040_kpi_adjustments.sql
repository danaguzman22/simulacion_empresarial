-- 0040 (#95): a manual KPI change records HOW it was made (new value, amount or percent), the quantity and an optional
-- public reason for the wall. ADDS three nullable columns to game_kpi_changes (existing rows stay null: no backfill,
-- no rewrite), two CHECKs that existing rows already satisfy, and one BEFORE INSERT check. Nothing is replaced.
ALTER TABLE "game_kpi_changes" ADD COLUMN "adjust_mode" text;--> statement-breakpoint
ALTER TABLE "game_kpi_changes" ADD COLUMN "adjust_amount" numeric;--> statement-breakpoint
ALTER TABLE "game_kpi_changes" ADD COLUMN "public_reason" text;--> statement-breakpoint
ALTER TABLE "game_kpi_changes" ADD CONSTRAINT "game_kpi_changes_adjust_valid" CHECK (("game_kpi_changes"."adjust_mode" is null and "game_kpi_changes"."adjust_amount" is null) or ("game_kpi_changes"."source" = 'manual' and (("game_kpi_changes"."adjust_mode" = 'value' and "game_kpi_changes"."adjust_amount" is null) or ("game_kpi_changes"."adjust_mode" = 'amount' and "game_kpi_changes"."adjust_amount" is not null and "game_kpi_changes"."adjust_amount" <> 0 and abs("game_kpi_changes"."adjust_amount") < 1000000000000000000000000) or ("game_kpi_changes"."adjust_mode" = 'percent' and "game_kpi_changes"."adjust_amount" is not null and "game_kpi_changes"."adjust_amount" <> 0 and "game_kpi_changes"."adjust_amount" >= -100 and "game_kpi_changes"."adjust_amount" <= 1000))));--> statement-breakpoint
ALTER TABLE "game_kpi_changes" ADD CONSTRAINT "game_kpi_changes_reason_valid" CHECK ("game_kpi_changes"."public_reason" is null or ("game_kpi_changes"."source" = 'manual' and "game_kpi_changes"."public_reason" = btrim("game_kpi_changes"."public_reason") and char_length("game_kpi_changes"."public_reason") between 1 and 120 and "game_kpi_changes"."public_reason" !~ '[[:cntrl:]]'));
--> statement-breakpoint
-- The adjustment must be true (the server recalculates it; the database checks it again):
-- - a public reason only comes with a recorded mode;
-- - "amount" and "percent" only on numeric KPIs, from a number to a number;
-- - amount: rounded to the KPI precision, and after = before + amount;
-- - percent: up to 2 decimals, and after = before x (1 + percent / 100) rounded to the KPI precision (round():
--   halves away from zero, the same rule as the app);
-- - "value": the new value as typed (the existing guards and the app check the rest, as before 0040).
CREATE FUNCTION public.check_game_kpi_adjustment() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE k public.kpi_definitions%ROWTYPE; before_value numeric; after_value numeric;
BEGIN
  IF NEW.adjust_mode IS NULL THEN
    IF NEW.public_reason IS NOT NULL THEN RAISE EXCEPTION 'KPI_ADJUSTMENT_INVALID'; END IF;
    RETURN NEW;
  END IF;
  SELECT * INTO k FROM public.kpi_definitions WHERE id=NEW.kpi_definition_id AND campaign_id=NEW.campaign_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'KPI_ADJUSTMENT_INVALID'; END IF;
  IF NEW.adjust_mode='value' THEN RETURN NEW; END IF;
  IF k.value_type<>'numeric' OR jsonb_typeof(NEW.before->'value')<>'string' OR jsonb_typeof(NEW.after->'value')<>'string'
     OR NEW.before->>'ordinalKey' IS NOT NULL OR NEW.after->>'ordinalKey' IS NOT NULL THEN
    RAISE EXCEPTION 'KPI_ADJUSTMENT_INVALID';
  END IF;
  before_value := (NEW.before->>'value')::numeric;
  after_value := (NEW.after->>'value')::numeric;
  IF NEW.adjust_mode='amount' AND (NEW.adjust_amount<>round(NEW.adjust_amount,k.precision) OR after_value<>before_value+NEW.adjust_amount) THEN
    RAISE EXCEPTION 'KPI_ADJUSTMENT_INVALID';
  END IF;
  IF NEW.adjust_mode='percent' AND (NEW.adjust_amount<>round(NEW.adjust_amount,2) OR after_value<>round(before_value*(1+NEW.adjust_amount/100),k.precision)) THEN
    RAISE EXCEPTION 'KPI_ADJUSTMENT_INVALID';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER game_kpi_changes_adjustment_check BEFORE INSERT ON public.game_kpi_changes FOR EACH ROW EXECUTE FUNCTION public.check_game_kpi_adjustment();
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.check_game_kpi_adjustment() FROM PUBLIC, anon, authenticated;
