import { notFound, redirect } from "next/navigation";
import { listCampaignGames } from "@/features/games/application/list-campaign-games";
import { CampaignGames } from "@/features/games/components/CampaignGames";

export const dynamic = "force-dynamic";

// #78: Partidas, the first tab of the campaign (the header and tabs come from the layout).
// #107: after deleting a game the app lands here with ?aviso=partida-eliminada; only that fixed value shows a notice.
export default async function CampaignGamesTab({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aviso?: string | string[] }> }) {
  const [{ id }, { aviso }] = await Promise.all([params, searchParams]);
  const result = await listCampaignGames(id);
  if (result.status === "unauthenticated") redirect("/login/master");
  if (result.status === "not-found") notFound();
  return <>
    {aviso === "partida-eliminada" && <p role="status" className="mb-6 rounded-2xl border border-emerald-300/30 bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-200">Partida eliminada.</p>}
    <CampaignGames campaignId={result.campaign.id} games={result.games} canCreateGame={result.canCreateGame} />
  </>;
}
