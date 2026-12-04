"use client";
import { useActionState } from "react";
import { dark } from "@/components/shared/dark-theme";
import { changeDisplayName, type NameState } from "../application/profile-actions";

export function DisplayNameForm({ current }: { current: string }) {
  const [state, action, pending] = useActionState<NameState, FormData>(changeDisplayName, {});
  return <form action={action} className="mt-3 space-y-3">
    <label className="block text-sm font-semibold">Cómo se muestra tu nombre
      <input name="displayName" defaultValue={current} required minLength={2} maxLength={80} autoComplete="name"
        className={`mt-1 block min-h-11 w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] px-3 text-base text-[#E6EDF3] ${dark.focus}`} />
    </label>
    <p className={`text-xs ${dark.muted}`}>Lo ven tu equipo, el Master y el muro de la partida. Usá tu nombre y apellido.</p>
    <button disabled={pending} className={`min-h-11 rounded-xl px-5 text-sm font-black disabled:opacity-50 ${dark.primary} ${dark.focus}`}>{pending ? "Guardando…" : "Guardar"}</button>
    <p role="status" className={`text-sm ${state.error ? "text-rose-300" : "text-[#6EE7A8]"}`}>{state.error ?? state.success}</p>
  </form>;
}
