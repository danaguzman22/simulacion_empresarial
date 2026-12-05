"use server";
import { revalidatePath } from "next/cache";
import { getAuthenticatedUserId } from "@/features/auth/application/get-authenticated-user-id";
import { PreparationError } from "@/features/preparation/domain/preparation";
import { undoAbilityUse, spendAbility } from "../repositories/ability-use.repository";

export type AbilityActionResult = { ok: true; replayed: boolean } | { ok: false; message: string };

// #23: the participant uses an ability of its card. The operation id makes a retry (double tap, slow network) safe.
export async function spendAbilityAction(gameId: string, abilityIndex: number, operationId: string): Promise<AbilityActionResult> {
  const actor = await getAuthenticatedUserId();
  if (!actor) return { ok: false, message: "Iniciá sesión nuevamente." };
  try {
    const result = await spendAbility(actor, { gameId, abilityIndex, operationId });
    revalidatePath(`/alumno/partidas/${gameId}`, "layout");
    revalidatePath(`/master/partidas/${gameId}`, "layout");
    return { ok: true, replayed: result.replayed };
  } catch (error) {
    if (error instanceof PreparationError) return { ok: false, message: error.message };
    console.error("Error al usar una habilidad", error);
    return { ok: false, message: "No se pudo confirmar el uso. Reintentá: se conserva la misma operación." };
  }
}

export type UndoState = { error?: string; success?: string };

// The Master or a Co-Master undoes a use from the Control tab.
export async function undoAbilityUseAction(_previous: UndoState, form: FormData): Promise<UndoState> {
  const actor = await getAuthenticatedUserId();
  if (!actor) return { error: "Iniciá sesión nuevamente." };
  const gameId = form.get("gameId"), useId = form.get("useId");
  try {
    const result = await undoAbilityUse(actor, { gameId, useId });
    revalidatePath(`/master/partidas/${String(gameId)}`, "layout");
    revalidatePath(`/alumno/partidas/${String(gameId)}`, "layout");
    return { success: result.changed ? "Uso deshecho." : "Ese uso ya estaba deshecho." };
  } catch (error) {
    if (error instanceof PreparationError) return { error: error.message };
    console.error("Error al deshacer un uso de habilidad", error);
    return { error: "No se pudo deshacer el uso. Recargá la página y probá de nuevo." };
  }
}
