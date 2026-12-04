import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { campaignMembers, campaignRoleChanges, campaigns, gameCardAssignments, profiles } from "@/db/schema";
import { requireCampaignInstitution, requireInstitutionMember } from "@/features/institutions/repositories/institution-access";
import { PreparationError } from "@/features/preparation/domain/preparation";
import type { Transaction } from "@/features/preparation/repositories/preparation.repository";
import { canManageCampaignRoles, canSeeCampaignRoles, type CampaignRole, type CampaignRoleCommand } from "../domain/campaign-roles";

export class CampaignRoleError extends PreparationError {}

// D-48: someone who is a member of any game of the campaign cannot get a role in it (Master, Co-Master,
// Observer). Every place that gives a campaign role calls this inside its transaction; the database refuses it
// too (GAME_MEMBER_CANNOT_BE_CAMPAIGN_STAFF, 0036).
export async function requireNotGameMember(tx: Transaction, campaignId: string, profileId: string) {
  const [member] = await tx.select({ id: gameCardAssignments.id }).from(gameCardAssignments)
    .where(and(eq(gameCardAssignments.campaignId, campaignId), eq(gameCardAssignments.profileId, profileId))).limit(1);
  if (member) throw new CampaignRoleError("Primero quitala de los equipos de las partidas de esta campaña.");
}

async function actorRole(tx: Transaction, campaignId: string, actorId: string, write: boolean) {
  const query = tx.select({ role: campaignMembers.role }).from(campaignMembers).where(and(eq(campaignMembers.campaignId, campaignId), eq(campaignMembers.profileId, actorId)));
  const [member] = write ? await query.for("share") : await query;
  return member?.role;
}

// #9: the Miembros section. Master and Co-Master see who has a role and the history; only the Master changes it.
export async function readCampaignRoles(campaignId: string, actorId: string) {
  return db.transaction(async tx => {
    const role = await actorRole(tx, campaignId, actorId, false);
    if (!role || !canSeeCampaignRoles(role)) throw new CampaignRoleError("No tenés acceso a los miembros de esta campaña.");
    const company = await requireCampaignInstitution(tx, campaignId, actorId);
    const people = await tx.select({ profileId: campaignMembers.profileId, name: profiles.displayName, role: campaignMembers.role })
      .from(campaignMembers).innerJoin(profiles, eq(profiles.id, campaignMembers.profileId))
      .where(eq(campaignMembers.campaignId, campaignId)).orderBy(sql`case ${campaignMembers.role} when 'master' then 0 when 'co_master' then 1 else 2 end`, asc(profiles.displayName));
    const actor = alias(profiles, "actor"), person = alias(profiles, "person");
    const history = await tx.select({ id: campaignRoleChanges.id, actorName: actor.displayName, personName: person.displayName, role: campaignRoleChanges.role, operation: campaignRoleChanges.operation, createdAt: campaignRoleChanges.createdAt })
      .from(campaignRoleChanges).innerJoin(actor, eq(actor.id, campaignRoleChanges.actorId)).innerJoin(person, eq(person.id, campaignRoleChanges.profileId))
      .where(eq(campaignRoleChanges.campaignId, campaignId)).orderBy(desc(campaignRoleChanges.createdAt), desc(campaignRoleChanges.id)).limit(50);
    return {
      people: people.map(p => ({ ...p, role: p.role as CampaignRole })),
      history: history.map(h => ({ ...h, role: h.role as Exclude<CampaignRole, "master">, operation: h.operation as "add" | "remove" })),
      canManage: canManageCampaignRoles(role) && !!company.institutionId,
      legacy: !company.institutionId,
    };
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
}

// Adds a Co-Master or Observer by the e-mail of an ACTIVE member of the institution (D-25), or removes one. Only the
// Master; the Master itself is never removed. The change and its record go in one transaction: the database refuses
// a change without its record, or a record that is not true (0038).
export async function changeCampaignRole(actorId: string, command: CampaignRoleCommand) {
  return db.transaction(async tx => {
    // Same lock as the database guards (the campaign row), then the permission, rechecked under the lock.
    await tx.select({ id: campaigns.id }).from(campaigns).where(eq(campaigns.id, command.campaignId)).for("update");
    const role = await actorRole(tx, command.campaignId, actorId, true);
    if (!role || !canManageCampaignRoles(role)) throw new CampaignRoleError("Solo el Master de la campaña puede sumar o quitar Co-Masters y Observadores.");
    const company = await requireCampaignInstitution(tx, command.campaignId, actorId, true);
    if (!company.institutionId) throw new CampaignRoleError("La empresa está pendiente de vinculación institucional.");
    if (command.operation === "add") {
      const users = await tx.execute(sql`select f.profile_id from public.find_registered_profile_by_email(${command.email}) f join public.institution_members m on m.profile_id=f.profile_id where m.institution_id=${company.institutionId}::uuid and m.status='active'`);
      if (users.length !== 1) throw new CampaignRoleError("No hay una cuenta con ese correo entre los miembros aprobados de la institución. La persona tiene que pedir acceso primero.");
      const profileId = String(users[0].profile_id);
      await requireInstitutionMember(tx, company.institutionId, profileId, true);
      const [existing] = await tx.select({ role: campaignMembers.role }).from(campaignMembers).where(and(eq(campaignMembers.campaignId, command.campaignId), eq(campaignMembers.profileId, profileId)));
      if (existing?.role === command.role) return { profileId, changed: false };
      if (existing) throw new CampaignRoleError("Esa persona ya tiene un rol en esta campaña. Para cambiarlo, quitala y volvé a sumarla.");
      await requireNotGameMember(tx, command.campaignId, profileId);
      await tx.insert(campaignMembers).values({ campaignId: command.campaignId, profileId, role: command.role });
      await tx.insert(campaignRoleChanges).values({ campaignId: command.campaignId, actorId, profileId, role: command.role, operation: "add" });
      return { profileId, changed: true };
    }
    const [target] = await tx.select({ id: campaignMembers.id, role: campaignMembers.role }).from(campaignMembers).where(and(eq(campaignMembers.campaignId, command.campaignId), eq(campaignMembers.profileId, command.profileId))).for("update");
    if (!target) return { profileId: command.profileId, changed: false };
    if (target.role === "master") throw new CampaignRoleError("Al Master de la campaña no se lo puede quitar.");
    await tx.delete(campaignMembers).where(eq(campaignMembers.id, target.id));
    await tx.insert(campaignRoleChanges).values({ campaignId: command.campaignId, actorId, profileId: command.profileId, role: target.role, operation: "remove" });
    return { profileId: command.profileId, changed: true };
  });
}

