import { getGameLifecycle } from "../application/get-game-lifecycle";
import { GameFinishForm } from "./GameFinishForm";
import { GameResetForm } from "./GameResetForm";
import { RestartCompletedGameForm } from "./RestartCompletedGameForm";
import { GameDeleteForm } from "./GameDeleteForm";
import { DangerZone } from "@/components/shared/DangerZone";
import { canResetGame } from "../domain/game";
// "actions" goes in the game header (finish, restart a completed game); "danger" is the folded danger zone at the
// end of every tab (#107: reset a game in progress, delete; D-58: no reset in evaluation); "snapshots" shows the frozen states inside the tabs.
// Starting a game lives in GameStartButton, next to the tab bar.
export async function GameLifecycle({ gameId, gameName = "", part }: { gameId: string; gameName?: string; part: "actions" | "danger" | "snapshots" }) {
  const data = await getGameLifecycle(gameId);
  if (!data) return null;
  if (part === "danger") {
    // Same conditions as before #107: only the Master, only the last game, never a completed one.
    if (!data.canManageLifecycle || !data.isLast || data.status === "completed") return null;
    const canReset = canResetGame(data.status, data.hasResetSnapshots);
    // #155: a game that was ever played is not deleted (it keeps its history); it can be reset.
    if (!canReset && !data.canDelete) return null;
    return <DangerZone>
      {canReset && <GameResetForm gameId={gameId} gameName={gameName} />}
      {data.canDelete && <GameDeleteForm gameId={gameId} gameName={gameName} />}
    </DangerZone>;
  }
  if (part === "actions") {
    const actions = data.canFinish || (data.canManageLifecycle && data.isLast && data.status === "completed");
    if (!actions && data.status !== "active" && data.status !== "evaluation") return null;
    return <section className="mt-6 border-t border-[#2F3D4C] pt-6" aria-label="Estado de la partida">
      {data.status === "active" && <h2 className="text-2xl font-black text-emerald-300">Partida activa</h2>}
      {data.status === "evaluation" && <h2 className="text-2xl font-black text-amber-300">Pendiente de evaluación</h2>}
      {data.canFinish && <GameFinishForm gameId={gameId} />}
      {data.canManageLifecycle && data.isLast && data.status === "completed" && <RestartCompletedGameForm gameId={gameId} suggestedName={data.suggestedNextName} />}
    </section>;
  }
  if (!data.snapshots.length) return null;
  return <section className="mt-8 rounded-3xl border border-[#2F3D4C] bg-[#202B38] p-6 md:p-8" aria-label="Estados guardados de la partida">
    <div className="grid gap-5 md:grid-cols-2">{data.snapshots.map(snapshot => <article key={snapshot.phase} className="rounded-2xl border border-[#2F3D4C] p-5">
      <h3 className="text-xl font-bold">{snapshot.phase === "initial" ? "Estado inicial" : snapshot.phase === "final" ? "Estado final" : "Estado actual"}</h3>
      <p className="mt-2 text-sm text-[#9FB0C2]">{snapshot.phase === "initial" ? "Snapshot congelado al iniciar." : snapshot.phase === "final" ? "Snapshot histórico congelado al finalizar." : "Copia independiente preparada para cambios futuros."}</p>
      <dl className="mt-4 space-y-3">{snapshot.values.map(v => <div key={v.id}><dt className="font-bold">{v.name}</dt><dd className="text-[#C2CDD8]">{v.value}</dd></div>)}</dl>
      {!snapshot.values.length && <p className="mt-4 text-[#9FB0C2]">Sin KPIs seleccionados.</p>}
    </article>)}</div>
  </section>;
}
