"use client";
import { useActionState } from "react";
import { saveRevealConfiguration } from "../application/reveal-actions";
// #155 (D-55): live = the game is active or paused: it can still change, never below the reveals already used.
export function RevealConfigurationForm({ gameId, card, live = false }: { gameId: string; live?: boolean; card: { id: string; revision: number; secretRevealLimit?: number | null; secretRevealSeconds?: number | null } }) {
  const [state, action, pending] = useActionState(saveRevealConfiguration, { message: "" });
  return <form action={action} className="mt-3 space-y-3 text-sm"><input type="hidden" name="gameId" value={gameId} /><input type="hidden" name="cardId" value={card.id} /><input type="hidden" name="revision" value={card.revision} />
    <label className="block">Máximo por departamento<input className="ml-3 w-24 rounded bg-[#1A2430] p-2" required type="number" name="limit" min={0} max={100} defaultValue={card.secretRevealLimit ?? 2} /></label>
    <label className="block">Duración en segundos<input className="ml-3 w-24 rounded bg-[#1A2430] p-2" required type="number" name="seconds" min={1} max={3600} defaultValue={card.secretRevealSeconds ?? 10} /></label>
    <p className="text-[#9FB0C2]">El cupo es compartido por toda la ficha. Cero deshabilita nuevas revelaciones.{live && " Con la partida en juego, el máximo no puede quedar por debajo de las que el departamento ya usó; el cambio queda en Registros."}</p>
    <button disabled={pending} className="rounded bg-[#38BDF8] font-bold text-[#0B1620] px-3 py-2 disabled:opacity-50">Guardar revelaciones</button><p role="status">{state.message}</p>
  </form>;
}
