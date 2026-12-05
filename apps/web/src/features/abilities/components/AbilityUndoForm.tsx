"use client";
import { useActionState } from "react";
import { undoAbilityUseAction, type UndoState } from "../application/ability-actions";

export function AbilityUndoForm({ gameId, useId, label }: { gameId: string; useId: string; label: string }) {
  const [state, action, pending] = useActionState<UndoState, FormData>(undoAbilityUseAction, {});
  return <form action={action} onSubmit={e => { if (!window.confirm(`¿Deshacer el uso de ${label}? Vuelve a estar disponible y sale del muro.`)) e.preventDefault(); }}>
    <input type="hidden" name="gameId" value={gameId} /><input type="hidden" name="useId" value={useId} />
    <button disabled={pending} className="rounded border border-[#38BDF8] px-3 py-1.5 text-sm disabled:opacity-50">{pending ? "Deshaciendo…" : "Deshacer"}</button>
    {state.error && <p role="status" className="mt-1 text-xs text-rose-300">{state.error}</p>}
  </form>;
}
