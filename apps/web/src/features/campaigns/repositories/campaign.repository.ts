import { inActiveInstitution, institutionAccessSql, requireCompanyInstitution } from "@/features/institutions/repositories/institution-access";
import { InstitutionError } from "@/features/institutions/domain/institution";
import "server-only";

import { and, asc, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { campaigns, campaignMembers, companies, institutions } from "@/db/schema";
import type { CreateCampaignInput } from "../domain/campaign";
import { requireNotGameMember } from "./campaign-roles.repository";

export async function createCampaign(input: CreateCampaignInput) {
  return db.transaction(async (tx) => {
    const company = await requireCompanyInstitution(tx, input.companyId, input.createdBy, true);
    if (company.createdBy !== input.createdBy || !company.institutionId) throw new InstitutionError("Vinculá la empresa a una institución antes de crear nuevas campañas.");
    const [campaign] = await tx
      .insert(campaigns)
      .values({
        companyId: input.companyId,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        createdBy: input.createdBy,
      })
      .returning();

    if (!campaign) {
      throw new Error("No se pudo obtener la campaña creada.");
    }

    // D-48: same check as any other campaign role (a new campaign has no games yet, so it always passes).
    await requireNotGameMember(tx, campaign.id, input.createdBy);
    await tx.insert(campaignMembers).values({
      campaignId: campaign.id,
      profileId: input.createdBy,
      role: "master",
    });

    return campaign;
  });
}

export async function findCampaignsByCompany(companyId: string, actorId: string) {
  return db
    .select({
      id: campaigns.id,
      name: campaigns.name,
      description: campaigns.description,
      status: campaigns.status,
    })
    .from(campaigns)
    .innerJoin(companies, eq(companies.id, campaigns.companyId))
    .where(and(eq(campaigns.companyId, companyId), eq(companies.createdBy, actorId), institutionAccessSql(companies.id, actorId)))
    .orderBy(asc(campaigns.createdAt), asc(campaigns.id));
}

export async function findCampaignByIdForMember(
  campaignId: string,
  profileId: string
) {
  const [campaign] = await db
    .select({
      id: campaigns.id,
      name: campaigns.name,
      description: campaigns.description,
      status: campaigns.status,
      createdAt: campaigns.createdAt,
      companyId: companies.id,
      companyName: companies.name,
      companyOwnerId: companies.createdBy,
      memberRole: campaignMembers.role,
    })
    .from(campaigns)
    .innerJoin(
      campaignMembers,
      and(
        eq(campaignMembers.campaignId, campaigns.id),
        eq(campaignMembers.profileId, profileId)
      )
    )
    .innerJoin(companies, eq(companies.id, campaigns.companyId))
    .where(and(eq(campaigns.id, campaignId), institutionAccessSql(companies.id, profileId)))
    .limit(1);

  return campaign ?? null;
}

// #9: "Campañas donde participo" in the Panel. Campaigns where the person has a role (Co-Master, Observador, or Master)
// in a company that is NOT theirs (their own companies are already under "Mis empresas"). Same institution rules as
// the rest of the Panel: only companies the person may access, in the active institution (D-32, D-39).
export async function findSharedCampaigns(profileId: string, institutionId?: string | null) {
  return db.select({ id: campaigns.id, name: campaigns.name, companyName: companies.name, institutionName: institutions.name, role: campaignMembers.role })
    .from(campaignMembers)
    .innerJoin(campaigns, eq(campaigns.id, campaignMembers.campaignId))
    .innerJoin(companies, eq(companies.id, campaigns.companyId))
    .leftJoin(institutions, eq(institutions.id, companies.institutionId))
    .where(and(eq(campaignMembers.profileId, profileId), ne(companies.createdBy, profileId), institutionAccessSql(companies.id, profileId), inActiveInstitution(companies.institutionId, institutionId)))
    .orderBy(desc(campaigns.createdAt), asc(campaigns.name));
}
