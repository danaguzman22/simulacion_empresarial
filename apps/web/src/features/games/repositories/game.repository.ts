import { institutionAccessSql, requireCampaignInstitution } from "@/features/institutions/repositories/institution-access";
import { copyCampaignCards } from "@/features/cards/repositories/card.repository";
import "server-only";

import { randomUUID } from "node:crypto";
import { createSuccessorGame } from "./create-successor.repository";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { access } from "@/features/preparation/repositories/preparation.repository";
import { db } from "@/db";
import { campaigns, campaignMembers, games, companies, gameLifecycleChanges } from "@/db/schema";
import { canCreateGame } from "../domain/game-access";
import { nextGameSequence, type GameType } from "../domain/game";

type CreateGameInput = {
  campaignId: string;
  profileId: string;
  name: string;
  description: string | null;
  type: GameType;
};

export async function createGame(input: CreateGameInput) {
  return db.transaction(async (tx) => {
    // Lock the parent even when there are no games yet.
    const [campaign] = await tx
      .select({ id: campaigns.id })
      .from(campaigns)
      .where(eq(campaigns.id, input.campaignId))
      .for("update");

    if (!campaign) {
      return { status: "not-found" } as const;
    }

    const [member] = await tx
      .select({ role: campaignMembers.role })
      .from(campaignMembers)
      .where(and(
        eq(campaignMembers.campaignId, campaign.id),
        eq(campaignMembers.profileId, input.profileId)
      ))
      .for("share");

    if (!member || !canCreateGame(member.role)) {
      return { status: "forbidden" } as const;
    }

    await requireCampaignInstitution(tx, campaign.id, input.profileId, true);
    const [last] = await tx.select().from(games).where(eq(games.campaignId, campaign.id)).orderBy(desc(games.sequence)).limit(1).for("update");
    if (last) {
      const game = await createSuccessorGame(tx, input.profileId, last, { name: input.name.trim(), description: input.description?.trim() || null, type: input.type, operationId: randomUUID() });
      return { status: "created", game } as const;
    }
    const sequence = nextGameSequence(null);
    const [game] = await tx
      .insert(games)
      .values({
        campaignId: campaign.id,
        sequence,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        type: input.type,
      })
      .returning({ id: games.id });

    if (!game) {
      throw new Error("No se pudo obtener la partida creada.");
    }

    // #107 (0037): the first game's creation is audited like its deletion (later games: 'create_from_previous').
    await tx.insert(gameLifecycleChanges).values({ operationId: randomUUID(), gameId: game.id, campaignId: campaign.id, actorId: input.profileId, operation: "create", details: { subjectGameId: game.id, sequence } });
    await copyCampaignCards(tx, campaign.id, game.id, input.profileId);
    return { status: "created", game } as const;
  }, { isolationLevel: "read committed" });
}

export async function findGamesByCampaign(campaignId: string, actorId: string) {
  return db
    .select({
      id: games.id,
      sequence: games.sequence,
      name: games.name,
      description: games.description,
      type: games.type,
      status: games.status,
    })
    .from(games)
    .innerJoin(campaigns, eq(campaigns.id, games.campaignId))
    .innerJoin(companies, eq(companies.id, campaigns.companyId))
    .innerJoin(campaignMembers, and(eq(campaignMembers.campaignId, games.campaignId), eq(campaignMembers.profileId, actorId)))
    .where(and(eq(games.campaignId, campaignId), institutionAccessSql(companies.id, actorId)))
    .orderBy(asc(games.sequence));
}


// #155 (D-59): the Master or the Co-Master edits the name and the description of a game, in any state. The actor is
// declared for this transaction (nexus.detail_actor): the database checks the role again and writes the history.
export async function updateGameDetails(actorId: string, input: { gameId: string; name: string; description: string | null }) {
  return db.transaction(async tx => {
    const { game } = await access(tx, input.gameId, actorId, true);
    if (game.name === input.name && (game.description ?? null) === input.description) return { changed: false };
    await tx.execute(sql`select set_config('nexus.detail_actor', ${actorId}, true)`);
    await tx.update(games).set({ name: input.name, description: input.description, updatedAt: new Date() }).where(eq(games.id, game.id));
    return { changed: true };
  });
}
