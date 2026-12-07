"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getAuthenticatedUserId } from "@/features/auth/application/get-authenticated-user-id";
import { PreparationError, UUID_PATTERN } from "@/features/preparation/domain/preparation";
import { deleteGame, finishGame, GameLifecycleError, resetGame, restartCompletedGame } from "../repositories/game-lifecycle.repository";
import { validateGameDetails } from "../domain/game";

export type GameLifecycleActionState = { error?: string; success?: string; gameId?: string };

export async function finishGameAction(_previous: GameLifecycleActionState, form: FormData): Promise<GameLifecycleActionState> {
  try {
    const actorId = await getAuthenticatedUserId();
    const gameId = String(form.get("gameId"));
    const operationId = String(form.get("operationId"));
    if (!actorId || !UUID_PATTERN.test(gameId) || !UUID_PATTERN.test(operationId)) throw new GameLifecycleError("Los datos de finalización no son válidos.");
    await finishGame(actorId, { gameId, operationId });
    revalidatePath(`/master/partidas/${gameId}`, "layout");
    revalidatePath("/master/campanas/[id]", "page");
    return { success: "Partida finalizada." };
  } catch (error) {
    if (error instanceof GameLifecycleError || error instanceof PreparationError) return { error: error.message };
    console.error("Error finalizando partida", error);
    return { error: "No se pudo finalizar la partida. Actualizá los datos antes de reintentar." };
  }
}

export async function resetGameAction(_previous: GameLifecycleActionState, form: FormData): Promise<GameLifecycleActionState> {
  try {
    const actorId = await getAuthenticatedUserId();
    const gameId = String(form.get("gameId"));
    const operationId = String(form.get("operationId"));
    if (!actorId || !UUID_PATTERN.test(gameId) || !UUID_PATTERN.test(operationId)) throw new GameLifecycleError("Los datos de reinicio no son válidos.");
    const result = await resetGame(actorId, { gameId, operationId, confirmName: form.get("confirmName") });
    revalidatePath(`/master/partidas/${gameId}`, "layout");
    return { success: result.inherited ? "Ejecución descartada. Se conservó la preparación elegida: KPIs, modos y valores iniciales. Podés configurarla nuevamente." : "Ejecución descartada. Podés editar los valores de preparación y reconfigurar los períodos." };
  } catch (error) {
    if (error instanceof GameLifecycleError || error instanceof PreparationError) return { error: error.message };
    console.error("Error reiniciando partida", error);
    return { error: "No se pudo reiniciar la partida. Actualizá los datos antes de reintentar." };
  }
}

export async function restartCompletedGameAction(_previous: GameLifecycleActionState, form: FormData): Promise<GameLifecycleActionState> {
  try {
    const actorId = await getAuthenticatedUserId();
    const gameId = String(form.get("gameId"));
    const operationId = String(form.get("operationId"));
    if (!actorId || !UUID_PATTERN.test(gameId) || !UUID_PATTERN.test(operationId)) throw new GameLifecycleError("Los datos de reinicio no son válidos.");
    const details = validateGameDetails(form.get("name"), null);
    if ("error" in details) return { error: details.error };
    const result = await restartCompletedGame(actorId, { gameId, operationId, name: details.name });
    revalidatePath("/master/campanas/[id]", "page");
    return { success: "Partida siguiente creada desde el estado final.", gameId: result.gameId };
  } catch (error) {
    if (error instanceof GameLifecycleError || error instanceof PreparationError) return { error: error.message };
    console.error("Error creando partida desde final", error);
    return { error: "No se pudo crear la nueva partida. Actualizá los datos antes de reintentar." };
  }
}

export async function deleteGameAction(_previous: GameLifecycleActionState, form: FormData): Promise<GameLifecycleActionState> {
  let campaignId: string;
  try {
    const actorId = await getAuthenticatedUserId();
    const gameId = String(form.get("gameId"));
    const operationId = String(form.get("operationId"));
    if (!actorId || !UUID_PATTERN.test(gameId) || !UUID_PATTERN.test(operationId)) throw new GameLifecycleError("Los datos de eliminación no son válidos.");
    const result = await deleteGame(actorId, { gameId, operationId, confirmName: form.get("confirmName") });
    campaignId = result.campaignId;
    revalidatePath("/master/campanas/[id]", "page");

  } catch (error) {
    if (error instanceof GameLifecycleError || error instanceof PreparationError) return { error: error.message };
    console.error("Error eliminando partida", error);
    return { error: "No se pudo eliminar la partida porque existen datos protegidos o cambió su estado. Actualizá los datos antes de reintentar." };
  }
  // #107: back to the campaign with "Partida eliminada" on top.
  redirect(`/master/campanas/${campaignId}?aviso=partida-eliminada`);
}
