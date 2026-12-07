"use server";
import { revalidatePath } from "next/cache";
import { getAuthenticatedUserId } from "@/features/auth/application/get-authenticated-user-id";
import { PreparationError, UUID_PATTERN } from "@/features/preparation/domain/preparation";
import { validateGameDetails } from "../domain/game";
import { updateGameDetails } from "../repositories/game.repository";

export type GameDetailsState = { error?: string; success?: string };

// #155 (D-59): edit the name and the description of a game (Master or Co-Master, any state; history in Registros).
export async function saveGameDetailsAction(_previous: GameDetailsState, form: FormData): Promise<GameDetailsState> {
  try {
    const actorId = await getAuthenticatedUserId();
    const gameId = String(form.get("gameId") ?? "");
    if (!actorId || !UUID_PATTERN.test(gameId)) return { error: "Datos inválidos. Recargá la página." };
    const details = validateGameDetails(form.get("name"), form.get("description"));
    if ("error" in details) return { error: details.error };
    const result = await updateGameDetails(actorId, { gameId, ...details });
    revalidatePath(`/master/partidas/${gameId}`, "layout");
    revalidatePath("/master/campanas/[id]", "page");
    return { success: result.changed ? "Partida actualizada." : "No había cambios." };
  } catch (error) {
    if (error instanceof PreparationError) return { error: error.message };
    console.error("Error editando la partida", error);
    return { error: "No se pudo guardar. Recargá los datos antes de reintentar." };
  }
}
