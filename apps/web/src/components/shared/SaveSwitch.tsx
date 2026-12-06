"use client";
import { useState, useTransition } from "react";
import { dark } from "./dark-theme";

// #174: a switch that saves as soon as it is tapped (same look as "Obligatorio" in Metas and Reglas). action calls an
// existing server action with the new value; the page refreshes from the server, so "checked" always comes from there.
// On the phone only the switch shows (the label stays for screen readers).
export function SaveSwitch({ label, checked, action, disabled = false }: { label: string; checked: boolean; action: (next: boolean) => Promise<{ error?: string }>; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return <div className="flex shrink-0 flex-col items-end">
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={pending || disabled}
      onClick={() => start(async () => { const result = await action(!checked); setError(result.error ?? null); })}
      className={`flex min-h-9 items-center gap-2 rounded-full px-2.5 text-xs font-bold transition disabled:opacity-50 sm:px-3 ${checked ? "bg-[#38BDF8]/15 text-[#7DD3FC]" : "bg-[#263344] text-[#C2CDD8]"} ${dark.focus}`}>
      <span aria-hidden className={`inline-block h-4 w-8 rounded-full p-0.5 ${checked ? "bg-[#38BDF8]" : "bg-[#2F3D4C]"}`}><span className={`block h-3 w-3 rounded-full bg-[#E6EDF3] transition motion-reduce:transition-none ${checked ? "translate-x-4" : ""}`} /></span>
      <span className="hidden sm:inline">{pending ? "Guardando…" : label}</span>
    </button>
    {error && <p role="alert" className="mt-1 max-w-56 text-right text-xs text-red-300">{error}</p>}
  </div>;
}
