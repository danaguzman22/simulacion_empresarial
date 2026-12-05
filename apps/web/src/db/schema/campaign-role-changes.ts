import { sql } from "drizzle-orm";
import { foreignKey, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { campaigns } from "./campaigns";
import { profiles } from "./profiles";

// #9: who added or removed a Co-Master or Observer of a campaign, and when. Written by the app in the same transaction
// as the change; the database accepts a row only when it is true (guard_campaign_role_change, 0038) and never edits it.
export const campaignRoleChanges = pgTable("campaign_role_changes", {
  id: uuid("id").defaultRandom().primaryKey(),
  campaignId: uuid("campaign_id").notNull(),
  actorId: uuid("actor_id").notNull(),
  profileId: uuid("profile_id").notNull(),
  role: text("role").notNull(),
  operation: text("operation").notNull(),
  transactionId: text("transaction_id").notNull().default(sql`pg_current_xact_id()::text`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("campaign_role_changes_campaign_idx").on(t.campaignId, t.createdAt),
  foreignKey({ name: "campaign_role_changes_campaign_fk", columns: [t.campaignId], foreignColumns: [campaigns.id] }).onDelete("restrict"),
  foreignKey({ name: "campaign_role_changes_actor_fk", columns: [t.actorId], foreignColumns: [profiles.id] }).onDelete("restrict"),
  foreignKey({ name: "campaign_role_changes_profile_fk", columns: [t.profileId], foreignColumns: [profiles.id] }).onDelete("restrict"),
]).enableRLS();
