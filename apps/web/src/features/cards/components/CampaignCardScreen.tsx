import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import type { Crumb } from "@/components/shared/Breadcrumbs";
import { dark } from "@/components/shared/dark-theme";
import { RouteBar } from "@/components/shared/RouteBar";
import { getCampaignDetail } from "@/features/campaigns/application/get-campaign-detail";
import { CardEditor, loadCardEditor } from "./CardEditor";
import { CardSheet, loadCardView } from "./CardSheet";

async function campaignCrumbs(campaignId: string) {
  const campaign = await getCampaignDetail(campaignId);
  if (campaign.status !== "found") notFound();
  const base = `/master/campanas/${campaign.campaign.id}`;
  return { scope: { kind: "campaign", id: campaign.campaign.id } as const, base, crumbs: [
    { label: "Panel", href: "/master" },
    { label: campaign.campaign.companyName, href: campaign.canReturnToCompany ? `/master/empresas/${campaign.campaign.companyId}` : undefined },
    { label: campaign.campaign.name, href: base },
    { label: "Fichas", href: `${base}/fichas` },
  ] };
}

// #128: a campaign card screen in the dark neutral theme: the route with "←", the title and the content.
function CardShell({ crumbs, title, subtitle, children }: { crumbs: Crumb[]; title: string; subtitle: string; children: ReactNode }) {
  return <main className={`min-h-screen font-sans ${dark.page}`}><div className="mx-auto max-w-4xl px-4 py-5">
    <RouteBar items={crumbs} />
    <h1 className="mt-5 break-words text-2xl font-extrabold md:text-3xl">{title}</h1>
    <p className={`mt-1 text-sm ${dark.muted}`}>{subtitle}</p>
    <div className="mt-6">{children}</div>
  </div></main>;
}

// #78: a campaign base card (new or existing) in its own edit screen: "Panel › <Empresa> › <Campaña> › Fichas › <Ficha>".
export async function CampaignCardScreen({ campaignId, cardId }: { campaignId: string; cardId: string | null }) {
  const { scope, base, crumbs } = await campaignCrumbs(campaignId);
  const editor = await loadCardEditor(scope, cardId);
  const title = editor.card ? `${editor.card.name}` : "Nueva ficha";
  return <CardShell title={editor.card ? `Editar: ${title}` : title} subtitle={editor.card ? "Ficha base de la campaña. Los cambios se usan al copiarla a una partida." : "Ficha base de la campaña."}
    crumbs={[...crumbs, ...(editor.card ? [{ label: editor.card.name, href: `${base}/fichas/${editor.card.id}` }, { label: "Editar" }] : [{ label: "Nueva ficha" }])]}>
    <CardEditor scope={scope} {...editor} doneHref={editor.card ? `${base}/fichas/${editor.card.id}` : `${base}/fichas`} />
  </CardShell>;
}

// #106: a campaign base card in view mode (the card).
export async function CampaignCardView({ campaignId, cardId }: { campaignId: string; cardId: string }) {
  const { scope, base, crumbs } = await campaignCrumbs(campaignId);
  const view = await loadCardView(scope, cardId);
  return <CardShell title={view.card.name} subtitle="Ficha base de la campaña." crumbs={[...crumbs, { label: view.card.name }]}>
    <CardSheet scope={scope} {...view} editHref={`${base}/fichas/${view.card.id}/editar`} />
  </CardShell>;
}
