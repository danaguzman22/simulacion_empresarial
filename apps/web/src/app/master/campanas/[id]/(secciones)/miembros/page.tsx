import { notFound, redirect } from "next/navigation";
import { getCampaignDetail } from "@/features/campaigns/application/get-campaign-detail";
import { CampaignRoles } from "@/features/campaigns/components/CampaignRoles";
import { canSeeCampaignRoles } from "@/features/campaigns/domain/campaign-roles";

export const dynamic = "force-dynamic";

// #9: Miembros of the campaign (Master, Co-Masters, Observers). The Observer does not have this section.
export default async function CampaignMembersTab({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getCampaignDetail(id);
  if (result.status === "unauthenticated") redirect("/login/master");
  if (result.status === "not-found") notFound();
  if (!canSeeCampaignRoles(result.memberRole)) redirect(`/master/campanas/${id}`);
  return <CampaignRoles campaignId={id} />;
}
