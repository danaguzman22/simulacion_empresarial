import { PreparationError } from "@/features/preparation/domain/preparation";
export class RevealError extends PreparationError {}
export type RevealResult = { status: "revealed"; text: string; operationId: string; expiresAt: string; remainingMs: number } | { status: "closed" | "expired" | "exhausted" | "already-open" | "unconfigured" };
export type RevealSummary = { limit: number; durationSeconds: number; used: number; enabled: boolean; configured: boolean; reason?: string | null };
export function validateRevealConfiguration(limit: number, seconds: number, revision: number) {
  if (!Number.isInteger(limit) || limit < 0 || limit > 100 || !Number.isInteger(seconds) || seconds < 1 || seconds > 3600 || !Number.isSafeInteger(revision) || revision < 0) throw new RevealError("Revisá cantidad (0–100), duración (1–3600 segundos) y revisión de la ficha.");
}

// D-60 (#154): why the participant cannot reveal right now. Mirrors public.secret_reveal_execution_open (0031), which
// stays the only rule: the game is active, no active period has expired without being closed, and not every period
// is completed. Returns null when that rule allows revealing.
export type RevealGameStatus = "draft" | "ready" | "active" | "paused" | "evaluation" | "completed" | "cancelled";
export type RevealRound = { status: string; endsAt: Date | string | null };
export function revealClosedReason(status: RevealGameStatus, rounds: RevealRound[], now: Date): string | null {
  if (status === "draft" || status === "ready") return "La partida todavía no empezó.";
  if (status === "paused") return "La partida está pausada.";
  if (status !== "active") return "La partida terminó.";
  if (rounds.some(r => r.status === "active" && r.endsAt !== null && new Date(r.endsAt).getTime() <= now.getTime())) return "Período vencido: esperá que el Master lo cierre.";
  if (rounds.length > 0 && rounds.every(r => r.status === "completed")) return "Terminaron todos los períodos.";
  return null;
}
// The database has the last word: if it says closed but the rule above found no reason (the state changed in between),
// the participant still gets a message.
export const revealClosedFallback = "No se puede revelar en este momento. Recargá en unos segundos.";
