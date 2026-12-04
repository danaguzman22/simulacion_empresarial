"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { recoverIfStaleApp } from "@/features/app-version/components/stale-app";
import { spendAbilityAction } from "../application/ability-actions";

// #23: "Usar" on the participant's card, with a confirmation. The same operation id is kept until the server answers,
// so a retry never spends a second use.
export function AbilityUseButton({ gameId, abilityIndex, name, remainingText }: { gameId: string; abilityIndex: number; name: string; remainingText: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const pending = useRef<string | null>(null);
  async function confirm() {
    if (busy) return;
    setBusy(true); setMessage("");
    pending.current ??= crypto.randomUUID();
    try {
      const result = await spendAbilityAction(gameId, abilityIndex, pending.current);
      if (result.ok) { pending.current = null; setConfirming(false); router.refresh(); }
      else { pending.current = null; setMessage(result.message); setConfirming(false); router.refresh(); }
    } catch (error) {
      if (!recoverIfStaleApp(error)) setMessage("No se pudo confirmar el uso. Reintentá: se conserva la misma operación.");
    } finally { setBusy(false); }
  }
  return <div className="mt-2">
    {!confirming
      ? <button type="button" onClick={() => setConfirming(true)} className="min-h-11 w-full rounded-lg bg-sky-500 px-3 py-2 text-sm font-black text-slate-950 hover:bg-sky-400">Usar</button>
      : <div role="group" aria-label={`Confirmar ${name}`} className="rounded-lg border border-sky-400/50 bg-slate-900 p-2">
          <p className="text-xs text-slate-200">¿Usar <b>{name}</b>? Se gasta para todo el departamento. {remainingText}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { pending.current = null; setConfirming(false); }} disabled={busy} className="min-h-11 rounded-lg border border-white/20 text-sm disabled:opacity-50">Cancelar</button>
            <button type="button" onClick={confirm} disabled={busy} className="min-h-11 rounded-lg bg-sky-500 text-sm font-black text-slate-950 disabled:opacity-50">{busy ? "Usando…" : "Confirmar"}</button>
          </div>
        </div>}
    {message && <p role="status" className="mt-1 text-xs text-rose-300">{message}</p>}
  </div>;
}
