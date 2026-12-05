// #9 (D-52): roles inside a campaign. The Master gives and takes the Co-Master and Observer roles; the Master itself
// is never removed (the database refuses it too, 0038).
export class CampaignRoleError extends Error {}

export type CampaignRole = "master" | "co_master" | "observer";
export type AssignableCampaignRole = "co_master" | "observer";

export const campaignRoleLabels: Record<CampaignRole, string> = { master: "Master", co_master: "Co-Master", observer: "Observador" };

export function canManageCampaignRoles(role: string) { return role === "master"; }
// Who sees the Miembros section: Master and Co-Master (the Observer only watches games).
export function canSeeCampaignRoles(role: string) { return role === "master" || role === "co_master"; }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type CampaignRoleCommand =
  | { operation: "add"; campaignId: string; email: string; role: AssignableCampaignRole }
  | { operation: "remove"; campaignId: string; profileId: string };

// Everything the browser sends is checked here before touching the database.
export function parseCampaignRoleCommand(input: { operation: unknown; campaignId: unknown; email?: unknown; role?: unknown; profileId?: unknown }): CampaignRoleCommand {
  if (typeof input.campaignId !== "string" || !UUID.test(input.campaignId)) throw new CampaignRoleError("Campaña no disponible.");
  if (input.operation === "add") {
    const email = typeof input.email === "string" ? input.email.trim() : "";
    if (!email || email.length > 254 || !EMAIL.test(email)) throw new CampaignRoleError("Escribí el correo con el que la persona entra a NEXUS.");
    if (input.role !== "co_master" && input.role !== "observer") throw new CampaignRoleError("Elegí Co-Master u Observador.");
    return { operation: "add", campaignId: input.campaignId, email, role: input.role };
  }
  if (input.operation === "remove") {
    if (typeof input.profileId !== "string" || !UUID.test(input.profileId)) throw new CampaignRoleError("Elegí a quién quitar.");
    return { operation: "remove", campaignId: input.campaignId, profileId: input.profileId };
  }
  throw new CampaignRoleError("Operación inválida.");
}
