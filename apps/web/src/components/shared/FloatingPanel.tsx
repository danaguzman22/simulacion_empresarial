"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pencil, Plus } from "lucide-react";
import { dark } from "./dark-theme";

// #174: "Crear…" / "Agregar…" in the Master screens: a button that opens a floating panel over the list, without
// pushing anything. PC: under the button, aligned to its right edge. Phone: across the whole width, below the top bar.
// Closes with "Cerrar", clicking outside or Escape. open/onOpenChange let another control open it (e.g. a "⋯" menu).
// compact: a small button that never takes the whole width (e.g. next to a title on the phone).
export function FloatingPanel({ label, title, children, open: controlled, onOpenChange, trigger = true, variant = "primary", width = "sm:w-[26rem]", compact = false, icon = "plus" }:
  { label: string; title?: string; children: ReactNode; open?: boolean; onOpenChange?: (open: boolean) => void; trigger?: boolean; variant?: "primary" | "secondary"; width?: string; compact?: boolean; icon?: "plus" | "edit" }) {
  const [own, setOwn] = useState(false);
  const open = controlled ?? own;
  const setOpen = (value: boolean) => { if (controlled === undefined) setOwn(value); onOpenChange?.(value); };
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef(setOpen);
  useEffect(() => { latest.current = setOpen; });
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !root.current?.contains(event.target as Node)) latest.current(false);
    };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  return <div ref={root} className={`relative ${compact ? "shrink-0" : "w-full sm:w-auto"}`}>
    {trigger && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
      className={`flex items-center justify-center gap-2 rounded-xl font-bold ${compact ? "min-h-9 px-3 text-xs sm:min-h-10 sm:text-sm" : "min-h-11 w-full px-4 text-sm sm:w-auto"} ${variant === "primary" ? dark.primary : dark.secondary} ${dark.focus}`}>
      {icon === "edit" ? <Pencil aria-hidden className="h-4 w-4" /> : <Plus aria-hidden className="h-4 w-4" />}{label}
    </button>}
    {open && <>
      <div aria-hidden className="fixed inset-0 z-40 bg-black/50 sm:hidden" />
      <div role="dialog" aria-label={title ?? label}
        className={`fixed inset-x-3 top-16 z-50 max-h-[calc(100svh-5rem)] overflow-y-auto rounded-2xl border border-[#2F3D4C] bg-[#202B38] p-5 shadow-2xl shadow-black/50 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:max-h-[75vh] ${width}`}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-extrabold">{title ?? label}</h3>
          <button type="button" onClick={() => setOpen(false)} className={`rounded text-sm font-semibold text-[#C2CDD8] hover:text-[#E6EDF3] ${dark.focus}`}>Cerrar</button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </>}
  </div>;
}
