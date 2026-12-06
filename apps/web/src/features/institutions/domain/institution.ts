import { PreparationError } from "@/features/preparation/domain/preparation";
export class InstitutionError extends PreparationError {}
export function validId(value: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new InstitutionError("Identificador inválido.");
}
export function canCreateSimulation(role: string) { return role === "admin" || role === "teacher"; }
// #165: what the person sees after asking to join (the app sends no e-mail: the request waits in "Mis solicitudes").
export const requestSentMessage = "Listo, tu pedido quedó enviado. Quien administra la institución lo tiene que aprobar; podés ver cómo va en Mis solicitudes.";

// #170: the sections of the institution detail (administration side); "solicitudes" first, it is the daily task.
export const institutionSections = ["solicitudes", "miembros", "contactos", "empresas"] as const;
export type InstitutionSection = (typeof institutionSections)[number];
export function institutionSection(value: unknown, hasLegacyCompanies: boolean): InstitutionSection {
  const found = institutionSections.find(s => s === value);
  return !found || (found === "empresas" && !hasLegacyCompanies) ? "solicitudes" : found;
}

// #170: the Panel notice with the pending access requests of the institutions the person administers.
export function pendingRequestsNotice(rows: { id: string; name: string; count: number }[]) {
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  if (!total) return null;
  return {
    text: total === 1 ? "Tenés 1 solicitud de acceso pendiente" : `Tenés ${total} solicitudes de acceso pendientes`,
    links: rows.map(r => ({ href: `/instituciones/${r.id}?seccion=solicitudes`, label: rows.length === 1 ? "Revisar solicitudes" : `Revisar en ${r.name} (${r.count})` })),
  };
}
