import { sql } from "drizzle-orm";
import { check, foreignKey, index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { campaigns } from "./campaigns";
import { games } from "./games";
import { profiles } from "./profiles";
import { gameRoleCards } from "./role-cards";

// #155 (D-55): every change to a game card while the game is active or paused, one row per changed field, with who,
// when, and the value before and after. Written ONLY by the database (game_role_cards trigger, 0041), never by the
// app; immutable. Records shows it; the Observer sees "modificado" without the values of the secret parts.
export const gameRoleCardChanges = pgTable("game_role_card_changes", {
  id: uuid("id").defaultRandom().primaryKey(),
  gameId: uuid("game_id").notNull(),
  campaignId: uuid("campaign_id").notNull(),
  cardId: uuid("card_id").notNull(),
  actorId: uuid("actor_id").notNull(),
  field: text("field").notNull(),
  before: jsonb("before"),
  after: jsonb("after"),
  transactionId: text("transaction_id").notNull().default(sql`pg_current_xact_id()::text`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("game_role_card_changes_game_idx").on(t.gameId, t.createdAt),
  foreignKey({ name: "game_role_card_changes_game_fk", columns: [t.gameId], foreignColumns: [games.id] }).onDelete("cascade"),
  foreignKey({ name: "game_role_card_changes_campaign_fk", columns: [t.campaignId], foreignColumns: [campaigns.id] }).onDelete("restrict"),
  foreignKey({ name: "game_role_card_changes_card_fk", columns: [t.cardId], foreignColumns: [gameRoleCards.id] }).onDelete("cascade"),
  foreignKey({ name: "game_role_card_changes_actor_fk", columns: [t.actorId], foreignColumns: [profiles.id] }).onDelete("restrict"),
]).enableRLS();

// #155 (D-59): every change of a game's name or description, in any state, with who and when. Written ONLY by the
// database (games trigger, 0041) with the actor the app declares for the transaction; immutable.
export const gameDetailChanges = pgTable("game_detail_changes", {
  id: uuid("id").defaultRandom().primaryKey(),
  gameId: uuid("game_id").notNull(),
  campaignId: uuid("campaign_id").notNull(),
  actorId: uuid("actor_id").notNull(),
  field: text("field").notNull(),
  before: text("before"),
  after: text("after"),
  transactionId: text("transaction_id").notNull().default(sql`pg_current_xact_id()::text`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("game_detail_changes_game_idx").on(t.gameId, t.createdAt),
  check("game_detail_changes_field_valid", sql`${t.field} in ('name','description')`),
  foreignKey({ name: "game_detail_changes_game_fk", columns: [t.gameId], foreignColumns: [games.id] }).onDelete("cascade"),
  foreignKey({ name: "game_detail_changes_campaign_fk", columns: [t.campaignId], foreignColumns: [campaigns.id] }).onDelete("restrict"),
  foreignKey({ name: "game_detail_changes_actor_fk", columns: [t.actorId], foreignColumns: [profiles.id] }).onDelete("restrict"),
]).enableRLS();
