import { sql } from "drizzle-orm";
import { pgTable, uuid, text, integer, timestamp, index, uniqueIndex, check, foreignKey } from "drizzle-orm/pg-core";
import { profiles } from "./profiles";
import { gameRoleCards } from "./role-cards";
// #23 (D-06, D-07, D-09, M-3): each use of an ability of a game card. The quota is the card's (the whole department
// shares it), like the secret reveals (0031). The database fills the ability and period snapshot and checks the quota
// (guard_card_ability_use, 0039). The Master or Co-Master can undo a use; Reset discards them; Delete removes them.
// round_id has no FK on purpose: Reset deletes the rounds but keeps the discarded uses as history.
export const cardAbilityUses = pgTable("card_ability_uses", {
  id: uuid("id").defaultRandom().primaryKey(), operationId: uuid("operation_id").notNull(),
  gameId: uuid("game_id").notNull(), campaignId: uuid("campaign_id").notNull(), cardId: uuid("card_id").notNull(),
  abilityIndex: integer("ability_index").notNull(),
  abilityName: text("ability_name").notNull(), useScope: text("use_scope"),
  roundId: uuid("round_id").notNull(), roundSequence: integer("round_sequence").notNull(), periodLabel: text("period_label").notNull(),
  actorId: uuid("actor_id").notNull().references(() => profiles.id),
  usedAt: timestamp("used_at", { withTimezone: true }).notNull().defaultNow(),
  undoneAt: timestamp("undone_at", { withTimezone: true }),
  undoneBy: uuid("undone_by").references(() => profiles.id),
  discardedAt: timestamp("discarded_at", { withTimezone: true }),
  transactionId: text("transaction_id").notNull().default(sql`pg_current_xact_id()::text`),
}, t => [uniqueIndex("card_ability_uses_operation_unique").on(t.operationId),
  index("card_ability_uses_card_current_idx").on(t.cardId, t.abilityIndex).where(sql`${t.undoneAt} is null and ${t.discardedAt} is null`),
  index("card_ability_uses_game_idx").on(t.gameId, t.usedAt),
  foreignKey({ name: "card_ability_uses_card_fk", columns: [t.cardId, t.gameId, t.campaignId], foreignColumns: [gameRoleCards.id, gameRoleCards.gameId, gameRoleCards.campaignId] }).onDelete("cascade"),
  check("card_ability_uses_index_valid", sql`${t.abilityIndex} >= 0`),
  check("card_ability_uses_undo_valid", sql`(${t.undoneAt} is null) = (${t.undoneBy} is null)`),
]).enableRLS();
