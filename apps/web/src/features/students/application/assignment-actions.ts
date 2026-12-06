"use server";
import { revalidatePath } from "next/cache";
import { getAuthenticatedUserId } from "@/features/auth/application/get-authenticated-user-id";
import { PreparationError } from "@/features/preparation/domain/preparation";
import { AssignmentError, type AssignmentCommand } from "../domain/assignment";
import { changeAssignment } from "../repositories/assignment.repository";
// #174: ok tells the Equipos screen that the change was saved (it adds several members one after the other).
export async function saveAssignment(_: { message: string; ok?: boolean }, form: FormData): Promise<{ message: string; ok?: boolean }> {
  const actor = await getAuthenticatedUserId();
  if (!actor) return { message: "Iniciá sesión nuevamente." };
  const command = { gameId: String(form.get("gameId") ?? ""), cardId: String(form.get("cardId") ?? ""), assignmentId: String(form.get("assignmentId") ?? ""), email: String(form.get("email") ?? ""), profileId: String(form.get("profileId") ?? ""), operation: String(form.get("operation") ?? ""), expectedRevision: Number(form.get("revision")) } as AssignmentCommand;
  try {
    await changeAssignment(actor, command);
    revalidatePath(`/master/partidas/${command.gameId}`, "layout");
    revalidatePath("/alumno", "layout");
    return { message: "Integrantes actualizados.", ok: true };
  } catch (e) { return { message: e instanceof AssignmentError || e instanceof PreparationError ? e.message : "No se pudo actualizar la asignación." }; }
}
