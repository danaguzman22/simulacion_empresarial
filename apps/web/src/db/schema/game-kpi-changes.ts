import { sql } from "drizzle-orm";
import { check, foreignKey, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { gameSituations } from "./situations";
import { gameRuleExecutions } from "./game-rules";
import { games } from "./games";
import { gameKpis, kpiDefinitions, gameStateSets } from "./preparation";
import { rounds } from "./rounds";
import { profiles } from "./profiles";

export const gameKpiChanges = pgTable("game_kpi_changes", {
  id: uuid("id").defaultRandom().primaryKey(),
  operationId: uuid("operation_id").notNull(),
  source: text("source").$type<"manual" | "situation" | "rule">().notNull().default("manual"),
  ruleExecutionId: uuid("rule_execution_id").references(()=>gameRuleExecutions.id,{onDelete:"restrict"}),
  situationId: uuid("situation_id").references(() => gameSituations.id, { onDelete: "restrict" }),
  effectType: text("effect_type").$type<"numeric_add">(),
  amount: numeric("amount"),
  gameId: uuid("game_id").notNull(),
  campaignId: uuid("campaign_id").notNull(),
  stateSetId: uuid("state_set_id").notNull(),
  roundId: uuid("round_id").notNull(),
  kpiDefinitionId: uuid("kpi_definition_id").notNull(),
  actorId: uuid("actor_id").references(() => profiles.id, { onDelete: "restrict" }),
  revision: integer("revision").notNull(),
  operation: text("operation").notNull().default("update"),
  requestHash: text("request_hash").notNull(),
  // #95 (0040): how a manual change was made (new value, amount or percent), its quantity and the public reason shown
  // on the wall. Null for situations, rules and manual changes made before 0040.
  adjustMode: text("adjust_mode").$type<"value" | "amount" | "percent">(),
  adjustAmount: numeric("adjust_amount"),
  publicReason: text("public_reason"),
  before: jsonb("before").notNull(),
  after: jsonb("after").notNull(),
  transactionId: text("transaction_id").notNull().default(sql`pg_current_xact_id()::text`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("game_kpi_changes_operation_unique").on(t.operationId),
  uniqueIndex("game_kpi_changes_state_revision_unique").on(t.stateSetId, t.revision, t.kpiDefinitionId),
  uniqueIndex("game_kpi_changes_situation_kpi_unique").on(t.situationId, t.kpiDefinitionId),
  uniqueIndex("game_kpi_changes_rule_kpi_unique").on(t.ruleExecutionId,t.kpiDefinitionId),
  check("game_kpi_changes_source_valid",sql`(${t.source}='manual' and ${t.actorId} is not null and ${t.ruleExecutionId} is null and ${t.situationId} is null and ${t.effectType} is null and ${t.amount} is null) or (${t.source}='situation' and ${t.actorId} is not null and ${t.ruleExecutionId} is null and ${t.situationId} is not null and ${t.effectType}='numeric_add' and ${t.amount} is not null and ${t.amount}::text not in ('NaN','Infinity','-Infinity')) or (${t.source}='rule' and ${t.ruleExecutionId} is not null and ${t.situationId} is null and ${t.effectType} is not null and ${t.effectType}='numeric_add' and ${t.amount} is not null and ${t.amount}::text not in ('NaN','Infinity','-Infinity'))`),
  index("game_kpi_changes_game_round_idx").on(t.gameId, t.roundId, t.createdAt),
  index("game_kpi_changes_game_kpi_idx").on(t.gameId, t.kpiDefinitionId, t.createdAt),
  foreignKey({ name: "game_kpi_changes_game_campaign_fk", columns: [t.gameId, t.campaignId], foreignColumns: [games.id, games.campaignId] }).onDelete("restrict"),
  foreignKey({ name: "game_kpi_changes_state_game_campaign_fk", columns: [t.stateSetId, t.gameId, t.campaignId], foreignColumns: [gameStateSets.id, gameStateSets.gameId, gameStateSets.campaignId] }).onDelete("restrict"),
  foreignKey({ name: "game_kpi_changes_round_game_campaign_fk", columns: [t.roundId, t.gameId, t.campaignId], foreignColumns: [rounds.id, rounds.gameId, rounds.campaignId] }).onDelete("restrict"),
  foreignKey({ name: "game_kpi_changes_kpi_game_campaign_fk", columns: [t.gameId, t.kpiDefinitionId, t.campaignId], foreignColumns: [gameKpis.gameId, gameKpis.kpiDefinitionId, gameKpis.campaignId] }).onDelete("restrict"),
  foreignKey({ name: "game_kpi_changes_definition_campaign_fk", columns: [t.kpiDefinitionId, t.campaignId], foreignColumns: [kpiDefinitions.id, kpiDefinitions.campaignId] }).onDelete("restrict"),
  check("game_kpi_changes_operation_valid", sql`${t.operation} = 'update'`),
  check("game_kpi_changes_adjust_valid", sql`(${t.adjustMode} is null and ${t.adjustAmount} is null) or (${t.source} = 'manual' and ((${t.adjustMode} = 'value' and ${t.adjustAmount} is null) or (${t.adjustMode} = 'amount' and ${t.adjustAmount} is not null and ${t.adjustAmount} <> 0 and abs(${t.adjustAmount}) < 1000000000000000000000000) or (${t.adjustMode} = 'percent' and ${t.adjustAmount} is not null and ${t.adjustAmount} <> 0 and ${t.adjustAmount} >= -100 and ${t.adjustAmount} <= 1000)))`),
  check("game_kpi_changes_reason_valid", sql`${t.publicReason} is null or (${t.source} = 'manual' and ${t.publicReason} = btrim(${t.publicReason}) and char_length(${t.publicReason}) between 1 and 120 and ${t.publicReason} !~ '[[:cntrl:]]')`),
  check("game_kpi_changes_revision_positive", sql`${t.revision} > 0`),
  check("game_kpi_changes_before_object", sql`jsonb_typeof(${t.before}) = 'object'`),
  check("game_kpi_changes_after_object", sql`jsonb_typeof(${t.after}) = 'object'`),
]).enableRLS();
