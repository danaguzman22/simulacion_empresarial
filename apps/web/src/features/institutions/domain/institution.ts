import { PreparationError } from "@/features/preparation/domain/preparation";
export class InstitutionError extends PreparationError {}
export function validId(value: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new InstitutionError("Identificador inválido.");
}
export function canCreateSimulation(role: string) { return role === "admin" || role === "teacher"; }
// #165: what the person sees after asking to join (the app sends no e-mail: the request waits in "Mis solicitudes").
export const requestSentMessage = "Listo, tu pedido quedó enviado. Quien administra la institución lo tiene que aprobar; podés ver cómo va en Mis solicitudes.";
