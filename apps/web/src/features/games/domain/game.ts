import type { games } from "@/db/schema";

export type GameType = typeof games.$inferSelect.type;
export type GameStatus = typeof games.$inferSelect.status;
export type GameListItem = Pick<
  typeof games.$inferSelect,
  "id" | "sequence" | "name" | "description" | "type" | "status"
>;

export const gameTypeLabels: Record<GameType, string> = {
  onboarding: "Preparación",
  development: "Desarrollo",
  final: "Final",
  custom: "Personalizada",
};

export const gameStatusLabels: Record<GameStatus, string> = {
  draft: "Borrador",
  ready: "Lista",
  active: "Activa",
  paused: "Pausada",
  evaluation: "Pendiente de evaluación",
  completed: "Completada",
  cancelled: "Cancelada",
};

// #111: the database numbers a campaign's games from 0 (games.sequence, unchanged); screens count from 1.
export function gameNumber(sequence: number) {
  return sequence + 1;
}

export function isGameType(value: string): value is GameType {
  return Object.prototype.hasOwnProperty.call(gameTypeLabels, value);
}

export function validateGameName(name: string): string | null {
  return name.trim() ? null : "Ingresá un nombre para la partida.";
}

export function nextGameSequence(maxSequence: number | null): number {
  const next = maxSequence === null ? 0 : maxSequence + 1;
  if (!Number.isInteger(next) || next < 0 || next > 2147483647) {
    throw new Error("No se puede asignar una nueva secuencia de partida.");
  }
  return next;
}

// D-58 (#153): "Reiniciar esta partida" (danger zone) only in preparation after a start, active or paused. Never in
// evaluation (the goals are being evaluated: finish it and use "Crear partida siguiente") nor completed (historical).
export const resettableStatuses: readonly GameStatus[] = ["draft", "ready", "active", "paused"];
export function canResetGame(status: GameStatus, hasResetSnapshots: boolean) {
  return hasResetSnapshots && resettableStatuses.includes(status);
}

// #155: a game that was ever played is never deleted (its history stays); it can be reset.
export const gamePlayedDeleteMessage = "Una partida que ya se jugó no se puede eliminar: su historia queda. Podés reiniciarla con «Reiniciar esta partida».";
export function canDeleteGame(status: GameStatus, startedAt: Date | string | null, wasReset: boolean) {
  return (status === "draft" || status === "ready") && !startedAt && !wasReset;
}

// #155 (D-59): the name and description of a game can be edited in any state (history kept by the database).
export const gameNameMax = 160, gameDescriptionMax = 2000;
export function validateGameDetails(name: unknown, description: unknown): { name: string; description: string | null } | { error: string } {
  if (typeof name !== "string" || (description !== null && description !== undefined && typeof description !== "string")) return { error: "Datos inválidos." };
  const cleanName = name.trim(), cleanDescription = (description ?? "").trim();
  if (!cleanName) return { error: "Ingresá un nombre para la partida." };
  if (cleanName.length > gameNameMax) return { error: `El nombre puede tener hasta ${gameNameMax} caracteres.` };
  if (cleanDescription.length > gameDescriptionMax) return { error: `La descripción puede tener hasta ${gameDescriptionMax} caracteres.` };
  return { name: cleanName, description: cleanDescription || null };
}

// #155: the name suggested for the next game: the number in parentheses at the end goes up by one, or "(2)" is added.
// "Partida prueba" → "Partida prueba (2)"; "Partida prueba (2)" → "Partida prueba (3)"; "X (reinicio)" → "X (2)".
export function nextGameName(name: string) {
  const base = name.trim().replace(/\s*\(reinicio\)$/i, "");
  const numbered = /^(.*?)\s*\((\d{1,6})\)$/.exec(base);
  const next = numbered ? `${numbered[1]} (${Number(numbered[2]) + 1})` : `${base} (2)`;
  return next.slice(0, gameNameMax);
}
