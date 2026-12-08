import { GameCrumbs } from "./GameCrumbs";
import type { ReactNode } from "react";
import { dark } from "@/components/shared/dark-theme";
import type { getGameDetail } from "../application/get-game-detail";
import { gameNumber, gameStatusLabels, gameTypeLabels, type GameStatus } from "../domain/game";

type GameDetailProps = Pick<
  Extract<Awaited<ReturnType<typeof getGameDetail>>, { status: "found" }>,
  "game"
> & { children?: ReactNode; actions?: ReactNode; nav?: ReactNode; edit?: ReactNode };

// #128: status tag colors (green running, amber preparing or waiting, gray closed).
const statusTones: Record<GameStatus, keyof typeof dark.status> = { draft: "draft", ready: "draft", active: "active", paused: "draft", evaluation: "draft", completed: "completed", cancelled: "completed" };

// #128: the game in the dark neutral theme: route with "←", a compact header (status, number, name, description,
// type, campaign, creation date) with the period and lifecycle actions, then the tabs.
// #155: edit = the "Editar" button of the name and description (Master and Co-Master).
export function GameDetail({ game, children, actions, nav, edit }: GameDetailProps) {
  return (
    <main className={`min-h-screen font-sans ${dark.page}`}>
      <div className="mx-auto max-w-6xl px-4 py-5">
        <GameCrumbs gameBase={`/master/partidas/${game.id}`} items={[{ label: "Panel", href: "/master" }, { label: game.companyName, href: game.canOpenCompany ? `/master/empresas/${game.companyId}` : undefined }, { label: game.campaignName, href: `/master/campanas/${game.campaignId}` }, { label: game.name }]} />

        <article className={`${dark.card} mt-4 p-5`}>
          <header className="relative">
            {edit && <div className="absolute right-0 top-0">{edit}</div>}
            <p className="flex flex-wrap items-center gap-2 pr-24">
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${dark.status[statusTones[game.status]]}`}>{gameStatusLabels[game.status]}</span>
              <span className={`text-[11px] font-semibold uppercase tracking-[0.25em] ${dark.muted}`}>Partida {gameNumber(game.sequence)}</span>
            </p>
            <h1 className={`mt-2 break-words text-2xl font-extrabold md:text-3xl ${edit ? "pr-24" : ""}`}>{game.name}</h1>
          </header>

          <p className={`mt-2 max-w-2xl whitespace-pre-wrap break-words text-sm leading-6 ${dark.soft}`}>
            {game.description || "Sin descripción."}
          </p>

          <dl className={`mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm ${dark.muted}`}>
            <div className="flex gap-1.5"><dt>Tipo</dt><dd className={`font-semibold ${dark.soft}`}>{gameTypeLabels[game.type]}</dd></div>
            <div className="flex min-w-0 gap-1.5"><dt>Campaña</dt><dd className={`break-words font-semibold ${dark.soft}`}>{game.campaignName}</dd></div>
            <div className="flex gap-1.5">
              <dt>Creada</dt>
              <dd className={dark.soft}>
                <time dateTime={game.createdAt.toISOString()}>
                  {game.createdAt.toLocaleDateString("es-AR", {
                    timeZone: "America/Argentina/Buenos_Aires",
                  })}
                </time>
              </dd>
            </div>
          </dl>
          {actions}
        </article>
        {nav}
        {children}
      </div>
    </main>
  );
}
