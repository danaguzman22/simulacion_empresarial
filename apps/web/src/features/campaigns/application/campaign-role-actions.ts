"use server";
import { revalidatePath } from "next/cache";
import { getAuthenticatedUserId } from "@/features/auth/application/get-authenticated-user-id";
import { PreparationError } from "@/features/preparation/domain/preparation";
import { CampaignRoleError, parseCampaignRoleCommand } from "../domain/campaign-roles";
import { changeCampaignRole } from "../repositories/campaign-roles.repository";

export type CampaignRoleState = { error?: string; success?: string };

// Database refusals that can still happen after the server checks (a race, or D-48 from the other side).
const databaseMessages: [RegExp, string][] = [
  [/GAME_MEMBER_CANNOT_BE_CAMPAIGN_STAFF/, "Primero quitala de los equipos de las partidas de esta campaña."],
  [/Approved institutional membership required/, "La persona tiene que ser miembro aprobado de la institución."],
  [/CAMPAIGN_MASTER_CANNOT_BE_REMOVED/, "Al Master de la campaña no se lo puede quitar."],
  [/CAMPAIGN_ROLE_CHANGE_/, "No se pudo registrar el cambio. Recargá la página y probá de nuevo."],
];

// #9: the Master adds a Co-Master or Observer by e-mail, or removes one. Everything is checked again on the server.
export async function campaignRoleAction(_previous: CampaignRoleState, form: FormData): Promise<CampaignRoleState> {
  const actorId = await getAuthenticatedUserId();
  if (!actorId) return { error: "Tu sesión no es válida. Volvé a iniciar sesión." };
  try {
    const command = parseCampaignRoleCommand({ operation: form.get("operation"), campaignId: form.get("campaignId"), email: form.get("email"), role: form.get("role"), profileId: form.get("profileId") });
    const result = await changeCampaignRole(actorId, command);
    revalidatePath(`/master/campanas/${command.campaignId}`, "layout");
    if (command.operation === "add") return { success: result.changed ? `Listo: ya es ${command.role === "co_master" ? "Co-Master" : "Observador"} de la campaña.` : "Ya tenía ese rol." };
    return { success: result.changed ? "Listo: se quitó su rol en la campaña." : "Ya no tenía rol en la campaña." };
  } catch (error) {
    if (error instanceof CampaignRoleError || error instanceof PreparationError) return { error: error.message };
    const text = error instanceof Error ? error.message : "";
    const known = databaseMessages.find(([pattern]) => pattern.test(text));
    if (known) return { error: known[1] };
    console.error("Error al cambiar un rol de campaña", error);
    return { error: "No se pudo guardar el cambio. Recargá la página y probá de nuevo." };
  }
}
