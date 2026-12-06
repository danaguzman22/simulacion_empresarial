import { redirect } from "next/navigation";
import { getInstitution } from "@/features/institutions/application/get-institutions";
import { InstitutionDetail } from "@/features/institutions/components/InstitutionDetail";
import { getAuthenticatedUserId } from "@/features/auth/application/get-authenticated-user-id";
import { readInstitutionContacts } from "@/features/nexus/repositories/nexus.repository";
import { institutionSection } from "@/features/institutions/domain/institution";
export const dynamic = "force-dynamic";
export default async function InstitutionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ seccion?: string }> }) {
  const { id } = await params, data = await getInstitution(id);
  // #170: one section per screen (?seccion=); "solicitudes" when missing or unknown.
  const section = institutionSection((await searchParams).seccion, data.legacyCompanies.length > 0);
  // #72: only administrators see the institution detail; members and participants go back to their list.
  if (!data.canManage) redirect("/instituciones");
  const actor = await getAuthenticatedUserId();
  return <InstitutionDetail data={data} section={section} contacts={section === "contactos" && actor ? await readInstitutionContacts(actor, id) : null} />;
}
