import "server-only";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { cardAbilityUses as uses, campaigns, companies, gameCardAssignments as assignments, gameRoleCards as cards, games, profiles, rounds } from "@/db/schema";
import { institutionAccessSql } from "@/features/institutions/repositories/institution-access";
import { access, type Transaction } from "@/features/preparation/repositories/preparation.repository";
import { AbilityError, abilityErrorMessage, UUID, validateUse, type AbilityUseRow } from "../domain/ability-use";

// #23: the running period of a game (active and not past its end), or null. Same rule as the database (0039).
export async function currentRoundId(tx: Transaction, gameId: string) {
  const [round] = await tx.select({ id: rounds.id }).from(rounds)
    .where(and(eq(rounds.gameId, gameId), eq(rounds.status, "active"), sql`${rounds.endsAt} > clock_timestamp()`));
  return round?.id ?? null;
}

// The card's current uses (not undone, not discarded by a Reset): what the participant's card needs.
export async function readCardAbilityUses(tx: Transaction, cardId: string): Promise<AbilityUseRow[]> {
  return tx.select({ abilityIndex: uses.abilityIndex, roundId: uses.roundId, roundSequence: uses.roundSequence, periodLabel: uses.periodLabel })
    .from(uses).where(and(eq(uses.cardId, cardId), isNull(uses.undoneAt), isNull(uses.discardedAt)));
}

const duplicateOperation = (error: unknown) => { const e = error as { message?: unknown; cause?: { message?: unknown; constraint_name?: unknown } } | null;
  return /card_ability_uses_operation_unique/.test(`${String(e?.message ?? "")} ${String(e?.cause?.message ?? "")} ${String(e?.cause?.constraint_name ?? "")}`); };

// The participant uses an ability of its own card. The card comes from the actor's assignment (never from the
// browser); the database fills the snapshot and checks quota, period and membership again. Idempotent per operation.
export async function spendAbility(actorId: string, input: { gameId: unknown; abilityIndex: unknown; operationId: unknown }) {
  const { gameId, abilityIndex, operationId } = validateUse(input);
  try {
    return await db.transaction(async tx => {
      const [existing] = await tx.select({ actorId: uses.actorId, gameId: uses.gameId, abilityIndex: uses.abilityIndex }).from(uses).where(eq(uses.operationId, operationId));
      if (existing) {
        if (existing.actorId !== actorId || existing.gameId !== gameId || existing.abilityIndex !== abilityIndex) throw new AbilityError("Operación inválida.");
        return { replayed: true };
      }
      const [assignment] = await tx.select({ cardId: assignments.cardId, campaignId: games.campaignId }).from(assignments)
        .innerJoin(games, and(eq(games.id, assignments.gameId), eq(games.campaignId, assignments.campaignId)))
        .innerJoin(campaigns, eq(campaigns.id, games.campaignId)).innerJoin(companies, eq(companies.id, campaigns.companyId))
        .where(and(eq(assignments.profileId, actorId), eq(assignments.gameId, gameId), institutionAccessSql(companies.id, actorId)));
      if (!assignment) throw new AbilityError("No tenés una ficha en esta partida.");
      const roundId = await currentRoundId(tx, gameId);
      if (!roundId) throw new AbilityError("Las habilidades se usan solo con un período en curso.");
      // ability_name, use_scope, round_sequence and period_label are filled by the database from the card and the period.
      await tx.insert(uses).values({ operationId, gameId, campaignId: assignment.campaignId, cardId: assignment.cardId, abilityIndex, abilityName: "", roundId, roundSequence: 0, periodLabel: "", actorId });
      return { replayed: false };
    }, { isolationLevel: "read committed" });
  } catch (error) {
    if (error instanceof AbilityError) throw error;
    if (duplicateOperation(error)) return { replayed: true };
    const message = abilityErrorMessage(error);
    if (message) throw new AbilityError(message);
    throw error;
  }
}

// The Master or a Co-Master undoes a use (once; the game active or paused). The use stops counting and leaves the wall.
export async function undoAbilityUse(actorId: string, input: { gameId: unknown; useId: unknown }) {
  if (typeof input.gameId !== "string" || !UUID.test(input.gameId) || typeof input.useId !== "string" || !UUID.test(input.useId)) throw new AbilityError("Uso no disponible.");
  const gameId = input.gameId, useId = input.useId;
  try {
    return await db.transaction(async tx => {
      const { game } = await access(tx, gameId, actorId, true);
      if (!["active", "paused"].includes(game.status)) throw new AbilityError("Los usos se deshacen con la partida activa o pausada.");
      const [use] = await tx.select({ id: uses.id, undoneAt: uses.undoneAt, discardedAt: uses.discardedAt }).from(uses).where(and(eq(uses.id, useId), eq(uses.gameId, gameId))).for("update");
      if (!use || use.discardedAt) throw new AbilityError("Uso no disponible.");
      if (use.undoneAt) return { changed: false };
      // undone_at is set by the database (0039).
      await tx.update(uses).set({ undoneBy: actorId }).where(eq(uses.id, use.id));
      return { changed: true };
    });
  } catch (error) {
    if (error instanceof AbilityError) throw error;
    const message = abilityErrorMessage(error);
    if (message) throw new AbilityError(message);
    throw error;
  }
}

// Control tab (Master and Co-Master): every use of the game that a Reset did not discard, newest first.
export async function readGameAbilityUses(gameId: string, actorId: string) {
  return db.transaction(async tx => {
    const { game } = await access(tx, gameId, actorId, false);
    const actor = alias(profiles, "actor"), undoer = alias(profiles, "undoer");
    const rows = await tx.select({ id: uses.id, department: cards.department, cardName: cards.name, ability: uses.abilityName, periodLabel: uses.periodLabel, roundSequence: uses.roundSequence,
      actorName: actor.displayName, usedAt: uses.usedAt, undoneAt: uses.undoneAt, undoneByName: undoer.displayName })
      .from(uses).innerJoin(cards, and(eq(cards.id, uses.cardId), eq(cards.gameId, uses.gameId), eq(cards.campaignId, uses.campaignId)))
      .innerJoin(actor, eq(actor.id, uses.actorId)).leftJoin(undoer, eq(undoer.id, uses.undoneBy))
      .where(and(eq(uses.gameId, gameId), eq(uses.campaignId, game.campaignId), isNull(uses.discardedAt)))
      .orderBy(desc(uses.usedAt), asc(uses.id));
    return { canUndo: game.status === "active" || game.status === "paused", uses: rows };
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
}
