// #23 (D-06, D-07, D-09, M-3): using the abilities of a card. The quota is the card's: every member of the department
// spends the same uses. "Por partida" counts every use in the game; "por ronda" only the uses in the current period.
// Passive abilities are always on and are never used. The database checks all of it again (0039).
import type { Ability } from "@/features/cards/domain/card-structure";
import { PreparationError } from "@/features/preparation/domain/preparation";

export class AbilityError extends PreparationError {}

export type AbilityUseRow = { abilityIndex: number; roundId: string; roundSequence: number; periodLabel: string };
export type AbilityState = {
  index: number; usable: boolean; passive: boolean; limit: number | null; scope: "game" | "round" | null;
  used: number; remaining: number | null; exhausted: boolean; periods: string[];
};

const scopeOf = (a: Ability): "game" | "round" => a.useScope === "round" ? "round" : "game";

// Uses must be the card's current ones (not undone, not discarded). currentRoundId: the running period, or null.
export function abilityStates(abilities: Ability[], uses: AbilityUseRow[], currentRoundId: string | null): AbilityState[] {
  return abilities.map((a, index) => {
    const passive = a.type === "passive";
    const mine = uses.filter(u => u.abilityIndex === index);
    const limit = passive ? null : a.useLimit;
    const scope = passive || limit === null ? null : scopeOf(a);
    const counted = scope === "round" ? mine.filter(u => u.roundId === currentRoundId) : mine;
    const used = counted.length;
    const remaining = limit === null ? null : Math.max(0, limit - used);
    const exhausted = remaining === 0;
    const periods = [...new Set(mine.sort((x, y) => x.roundSequence - y.roundSequence).map(u => `${u.periodLabel} ${u.roundSequence}`))];
    return { index, usable: !passive && !exhausted && currentRoundId !== null, passive, limit, scope, used, remaining, exhausted, periods };
  });
}

// M-3: the public notice. Never the remaining uses, the limit or the description (the card is the department's).
export function abilityWallTitle(input: { emoji: string; department: string; ability: string; periodLabel: string; roundSequence: number }) {
  return `${input.emoji ? `${input.emoji} ` : ""}${input.department} usó ${input.ability} · ${input.periodLabel} ${input.roundSequence}`;
}

// Database refusals (0039) in Spanish, for the participant and the Master.
const messages: [RegExp, string][] = [
  [/ABILITY_QUOTA_EXHAUSTED/, "Esa habilidad ya no tiene usos disponibles."],
  [/ABILITY_IS_PASSIVE/, "Las habilidades pasivas están siempre activas: no se usan."],
  [/ABILITY_NOT_FOUND/, "Esa habilidad no existe en tu ficha."],
  [/ABILITY_USE_REQUIRES_CURRENT_PERIOD|ABILITY_USE_GAME_NOT_RUNNING/, "Las habilidades se usan solo con un período en curso."],
  [/Current card assignment required|Institutional membership required/, "Ya no sos integrante de este departamento."],
  [/ABILITY_USE_UNDO_REQUIRES_MASTER/, "Solo el Master o el Co-Master pueden deshacer un uso."],
  [/ABILITY_USE_UNDO_INVALID/, "Ese uso ya no se puede deshacer (ya estaba deshecho, o la partida no está activa ni pausada)."],
];
export function abilityErrorMessage(error: unknown): string | null {
  const e = error as { message?: unknown; cause?: { message?: unknown } } | null;
  const text = `${typeof e?.message === "string" ? e.message : ""} ${typeof e?.cause?.message === "string" ? e.cause.message : ""}`;
  return messages.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validateUse(input: { gameId: unknown; abilityIndex: unknown; operationId: unknown }) {
  if (typeof input.gameId !== "string" || !UUID.test(input.gameId)) throw new AbilityError("Partida no disponible.");
  if (typeof input.operationId !== "string" || !UUID.test(input.operationId)) throw new AbilityError("Operación inválida.");
  if (typeof input.abilityIndex !== "number" || !Number.isSafeInteger(input.abilityIndex) || input.abilityIndex < 0 || input.abilityIndex > 100) throw new AbilityError("Habilidad inválida.");
  return { gameId: input.gameId, operationId: input.operationId, abilityIndex: input.abilityIndex };
}
