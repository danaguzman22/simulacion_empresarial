"use server";
import { revalidatePath } from "next/cache";
import { getAuthenticatedUserId } from "@/features/auth/application/get-authenticated-user-id";
import { cleanDisplayName } from "../domain/session";
import { updateOwnDisplayName } from "../repositories/session.repository";

export type NameState = { error?: string; success?: string };

// Cuenta: "Corregir cómo se muestra mi nombre". Only the person's own profile (from the session, never the browser).
export async function changeDisplayName(_previous: NameState, form: FormData): Promise<NameState> {
  const actor = await getAuthenticatedUserId();
  if (!actor) return { error: "Tu sesión no es válida. Volvé a iniciar sesión." };
  const name = cleanDisplayName(form.get("displayName"));
  if (!name) return { error: "Escribí tu nombre y apellido (entre 2 y 80 caracteres)." };
  const saved = await updateOwnDisplayName(actor, name);
  if (!saved) return { error: "No se pudo guardar. Recargá la página y probá de nuevo." };
  revalidatePath("/", "layout");
  return { success: `Listo: ahora se muestra «${saved}».` };
}
