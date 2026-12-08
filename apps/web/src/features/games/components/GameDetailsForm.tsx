"use client";
import { useActionState } from "react";
import { FloatingPanel } from "@/components/shared/FloatingPanel";
import { dark } from "@/components/shared/dark-theme";
import { saveGameDetailsAction, type GameDetailsState } from "../application/game-details-actions";
import { gameDescriptionMax, gameNameMax } from "../domain/game";

const field = "mt-1.5 block w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] px-3 py-2.5 font-normal text-[#E6EDF3] outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25";

// #155 (D-59): "Editar" in the game header (Master and Co-Master, any state, also completed): name and description.
// The server validates them and the database keeps who changed what (Registros).
export function GameDetailsForm({ gameId, name, description }: { gameId: string; name: string; description: string | null }) {
  const [state, action, pending] = useActionState(saveGameDetailsAction, {} as GameDetailsState);
  return <FloatingPanel label="Editar" title="Editar la partida" variant="secondary" icon="edit" compact width="sm:w-[30rem]">
    <form action={action} className="space-y-4">
      <input type="hidden" name="gameId" value={gameId} />
      <label className="block text-sm font-semibold text-[#C2CDD8]">Nombre
        <input name="name" required maxLength={gameNameMax} defaultValue={name} className={field} /></label>
      <label className="block text-sm font-semibold text-[#C2CDD8]">Descripción (opcional)
        <textarea name="description" rows={3} maxLength={gameDescriptionMax} defaultValue={description ?? ""} className={field} /></label>
      <p className={`text-xs ${dark.muted}`}>El cambio queda en Registros, con quién y cuándo.</p>
      {state.error && <p role="alert" className="text-sm text-[#F4A3A3]">{state.error}</p>}
      {state.success && <p role="status" className="text-sm text-[#6EE7A8]">{state.success}</p>}
      <button disabled={pending} className={`min-h-11 w-full rounded-xl px-4 text-sm font-black disabled:opacity-50 ${dark.primary} ${dark.focus}`}>{pending ? "Guardando…" : "Guardar"}</button>
    </form>
  </FloatingPanel>;
}
