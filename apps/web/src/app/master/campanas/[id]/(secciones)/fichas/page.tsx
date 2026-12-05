import { notFound, redirect } from "next/navigation";
import { RoleCards } from "@/features/cards/components/RoleCards";
import { getCampaignDetail } from "@/features/campaigns/application/get-campaign-detail";
import { canSeeCampaignRoles } from "@/features/campaigns/domain/campaign-roles";

export const dynamic = "force-dynamic";

// #78: Fichas, the base cards of the campaign. Creating and editing open in their own screen.
export default async function CampaignCardsTab({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // #9: the Observer does not see cards (the server refuses them too).
  const result = await getCampaignDetail(id);
  if (result.status === "unauthenticated") redirect("/login/master");
  if (result.status === "not-found") notFound();
  if (!canSeeCampaignRoles(result.memberRole)) redirect(`/master/campanas/${id}`);
  return <RoleCards scope={{ kind: "campaign", id }} />;
}
