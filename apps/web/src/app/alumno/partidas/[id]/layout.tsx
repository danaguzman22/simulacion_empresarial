import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUserId } from "@/features/auth/application/get-authenticated-user-id";
import { loadDashboard } from "@/features/dashboard/application/get-dashboard";
import { gameStatusLabels } from "@/features/games/domain/game";
import { dark } from "@/components/shared/dark-theme";
import { PendingGameNotice } from "@/features/students/components/PendingGameNotice";
import { readPendingAssignedGame } from "@/features/students/repositories/student.repository";
import { isUuid } from "@/features/students/domain/assignment";

export const dynamic = "force-dynamic";

// Participant's game page (#32): Mi ficha and Dashboard (since the pilot front they are in the portal's bar). Only a participant with a card in this game,
// once it started, gets in; staff go to the Panel. Before Start, the participant sees "todavía no empezó".
export default async function StudentGameLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await getAuthenticatedUserId();
  if (!actor) redirect("/login/alumno");
  const data = await loadDashboard(id);
  // Staff of the campaign see the game in the Panel (D-48: they are not members of its games).
  if (data && data.viewer !== "participant") redirect(`/master/partidas/${id}`);
  if (!data) {
    // Before Start, a person with a card here gets the same message as in "Mis partidas", not a 404.
    const pending = isUuid(id) ? await readPendingAssignedGame(id, actor) : null;
    if (!pending) notFound();
    return <>
      <Breadcrumbs items={[{ label: "Mis partidas", href: "/alumno" }, { label: pending.name }]} />
      <section className={`${dark.card} mt-4 p-5`}><h1 className="text-xl font-bold">{pending.name}</h1><PendingGameNotice periods={pending} /></section>
    </>;
  }
  return <>
    <Breadcrumbs items={[{ label: "Mis partidas", href: "/alumno" }, { label: data.game.name }]} />
    <section className={`${dark.card} mt-4 px-5 py-3`}>
      <p className={`text-[11px] font-semibold uppercase tracking-[0.25em] ${dark.muted}`}>{data.game.campaignName} · {gameStatusLabels[data.game.status]}</p>
      <h1 className="truncate text-lg font-extrabold">{data.game.name}</h1>
    </section>
    {children}
  </>;
}
