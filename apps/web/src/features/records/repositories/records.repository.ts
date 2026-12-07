import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { gameKpiChanges, gameLifecycleChanges, gamePreparationChanges, gameRuleChanges, gameRuleExecutions, gameRules, gameSituations, gameStateSets, kpiDefinitions, profiles, roundChanges, rounds, cardAbilityUses, gameRoleCards, campaignMembers, gameRoleCardChanges, gameDetailChanges } from "@/db/schema";
import { access } from "@/features/preparation/repositories/preparation.repository";
import { PreparationError, UUID_PATTERN } from "@/features/preparation/domain/preparation";
import { observerHiddenCardFields, type RecordsSource } from "../domain/record";

/** A consistent, read-only snapshot. Never invokes polling/lazy close repositories. */
export async function readRecordsSource(gameId: string, actorId: string): Promise<RecordsSource> {
  if (!UUID_PATTERN.test(gameId)) throw new PreparationError("Partida no disponible.");
  return db.transaction(async tx => {
    // #9: the Observer sees Registros too (staff); everything else of the game is for Master and Co-Master.
    const { game, role } = await access(tx, gameId, actorId, false, "staff");
    const campaignId = game.campaignId;
    // Fixed query count: effects and actor/catalogue metadata are fetched in batches.
    const [periods, changes, situations, executions, ruleChanges, roundAudit, starts, lifecycle, ruleNames] = await Promise.all([
      tx.select({ id: rounds.id, sequence: rounds.sequence, status: rounds.status }).from(rounds).where(and(eq(rounds.gameId, gameId), eq(rounds.campaignId, campaignId))),
      tx.select({ id: gameKpiChanges.id, actorId: gameKpiChanges.actorId, createdAt: gameKpiChanges.createdAt, source: gameKpiChanges.source, roundId: gameKpiChanges.roundId, kpiDefinitionId: gameKpiChanges.kpiDefinitionId, situationId: gameKpiChanges.situationId, ruleExecutionId: gameKpiChanges.ruleExecutionId, before: gameKpiChanges.before, after: gameKpiChanges.after, amount: gameKpiChanges.amount , adjustMode: gameKpiChanges.adjustMode, adjustAmount: gameKpiChanges.adjustAmount, publicReason: gameKpiChanges.publicReason }).from(gameKpiChanges).where(and(eq(gameKpiChanges.gameId, gameId), eq(gameKpiChanges.campaignId, campaignId))),
      tx.select({ id: gameSituations.id, actorId: gameSituations.actorId, roundId: gameSituations.roundId, title: gameSituations.title, description: gameSituations.description, publishedAt: gameSituations.publishedAt }).from(gameSituations).where(and(eq(gameSituations.gameId, gameId), eq(gameSituations.campaignId, campaignId))),
      tx.select({ id: gameRuleExecutions.id, ruleId: gameRuleExecutions.ruleId, roundId: gameRuleExecutions.roundId, reason: gameRuleExecutions.reason, executedAt: gameRuleExecutions.executedAt }).from(gameRuleExecutions).where(and(eq(gameRuleExecutions.gameId, gameId), eq(gameRuleExecutions.campaignId, campaignId))),
      tx.select({ id: gameRuleChanges.id, ruleId: gameRuleChanges.ruleId, kpiDefinitionId: gameRuleChanges.kpiDefinitionId, revision: gameRuleChanges.revision, actorId: gameRuleChanges.actorId, createdAt: gameRuleChanges.createdAt, reason: gameRuleChanges.reason, beforeAmount: gameRuleChanges.beforeAmount, afterAmount: gameRuleChanges.afterAmount, discardedByResetId: gameRuleChanges.discardedByResetId }).from(gameRuleChanges).where(and(eq(gameRuleChanges.gameId, gameId), eq(gameRuleChanges.campaignId, campaignId))),
      tx.select({ id: roundChanges.id, actorId: roundChanges.actorId, createdAt: roundChanges.createdAt, roundId: roundChanges.roundId, operation: roundChanges.operation, details: roundChanges.details }).from(roundChanges).where(and(eq(roundChanges.gameId, gameId), eq(roundChanges.campaignId, campaignId))),
      tx.select({ id: gamePreparationChanges.id, actorId: gamePreparationChanges.actorId, createdAt: gamePreparationChanges.createdAt, details: gamePreparationChanges.details }).from(gamePreparationChanges)
        .innerJoin(gameStateSets, and(eq(gameStateSets.id, gamePreparationChanges.stateSetId), eq(gameStateSets.campaignId, campaignId)))
        .where(and(eq(gameStateSets.gameId, gameId), eq(gamePreparationChanges.campaignId, campaignId), eq(gamePreparationChanges.operation, "start_game"))),
      tx.select({ id: gameLifecycleChanges.id, actorId: gameLifecycleChanges.actorId, createdAt: gameLifecycleChanges.createdAt, operationId: gameLifecycleChanges.operationId, operation: gameLifecycleChanges.operation, details: gameLifecycleChanges.details }).from(gameLifecycleChanges).where(and(eq(gameLifecycleChanges.gameId, gameId), eq(gameLifecycleChanges.campaignId, campaignId))),
      tx.select({ id: gameRules.id, name: gameRules.name }).from(gameRules).where(and(eq(gameRules.gameId, gameId), eq(gameRules.campaignId, campaignId))),
    ]);
    // #23: ability uses with the department of the card (public card data only), also undone and discarded ones.
    const abilityUses = await tx.select({ id: cardAbilityUses.id, actorId: cardAbilityUses.actorId, roundId: cardAbilityUses.roundId, department: gameRoleCards.department,
      ability: cardAbilityUses.abilityName, periodLabel: cardAbilityUses.periodLabel, roundSequence: cardAbilityUses.roundSequence, usedAt: cardAbilityUses.usedAt,
      undoneAt: cardAbilityUses.undoneAt, undoneBy: cardAbilityUses.undoneBy, discardedAt: cardAbilityUses.discardedAt })
      .from(cardAbilityUses).innerJoin(gameRoleCards, and(eq(gameRoleCards.id, cardAbilityUses.cardId), eq(gameRoleCards.gameId, cardAbilityUses.gameId), eq(gameRoleCards.campaignId, cardAbilityUses.campaignId)))
      .where(and(eq(cardAbilityUses.gameId, gameId), eq(cardAbilityUses.campaignId, campaignId)));
    // #155: card edits during the game and name/description changes. For the Observer, the values of the private
    // fields never leave the server: only that they changed.
    const [cardRows, detailChanges] = await Promise.all([
      tx.select({ id: gameRoleCardChanges.id, actorId: gameRoleCardChanges.actorId, createdAt: gameRoleCardChanges.createdAt, transactionId: gameRoleCardChanges.transactionId,
        cardId: gameRoleCardChanges.cardId, card: gameRoleCards.department, field: gameRoleCardChanges.field, before: gameRoleCardChanges.before, after: gameRoleCardChanges.after })
        .from(gameRoleCardChanges).innerJoin(gameRoleCards, and(eq(gameRoleCards.id, gameRoleCardChanges.cardId), eq(gameRoleCards.gameId, gameRoleCardChanges.gameId)))
        .where(and(eq(gameRoleCardChanges.gameId, gameId), eq(gameRoleCardChanges.campaignId, campaignId))),
      tx.select({ id: gameDetailChanges.id, actorId: gameDetailChanges.actorId, createdAt: gameDetailChanges.createdAt, transactionId: gameDetailChanges.transactionId,
        field: gameDetailChanges.field, before: gameDetailChanges.before, after: gameDetailChanges.after })
        .from(gameDetailChanges).where(and(eq(gameDetailChanges.gameId, gameId), eq(gameDetailChanges.campaignId, campaignId))),
    ]);
    const cardChanges = cardRows.map(row => {
      const hidden = role === "observer" && observerHiddenCardFields.includes(row.field);
      return hidden ? { ...row, before: null, after: null, hidden } : { ...row, hidden };
    });
    // #95: the campaign role of each person (Registros say who made a manual change: name and role).
    const actorRoles = await tx.select({ id: campaignMembers.profileId, role: campaignMembers.role }).from(campaignMembers).where(eq(campaignMembers.campaignId, campaignId));
    const actorIds = [...new Set([...changes, ...situations, ...ruleChanges, ...roundAudit, ...starts, ...lifecycle, ...abilityUses, ...abilityUses.map(u => ({ actorId: u.undoneBy })), ...cardChanges, ...detailChanges].map(row => row.actorId).filter((id): id is string => id !== null))];
    const definitionIds = [...new Set([...changes, ...ruleChanges].map(row => row.kpiDefinitionId))];
    const [actors, definitions] = await Promise.all([
      actorIds.length ? tx.select({ id: profiles.id, displayName: profiles.displayName }).from(profiles).where(inArray(profiles.id, actorIds)) : [],
      definitionIds.length ? tx.select({ id: kpiDefinitions.id, name: kpiDefinitions.name, unit: kpiDefinitions.unit }).from(kpiDefinitions).where(and(eq(kpiDefinitions.campaignId, campaignId), inArray(kpiDefinitions.id, definitionIds))) : [],
    ]);
    return { periodLabel: game.periodLabel ?? "Período", status: game.status, periods, actors, definitions, rules: ruleNames, changes, situations, executions, ruleChanges, roundChanges: roundAudit, starts, lifecycle, abilityUses, actorRoles, cardChanges, detailChanges };
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
}
