"use client";
import { useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { dark } from "./dark-theme";

// hint: a short clarification in small print under the option (#184).
export type RowMenuItem = { label: string; onSelect: () => void; danger?: boolean; hint?: string };

// #174: the "⋯" menu of a row (Master screens). Closes when choosing, clicking outside or pressing Escape.
export function RowMenu({ label, items }: { label: string; items: RowMenuItem[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  if (!items.length) return null;
  return <div ref={root} className="relative shrink-0">
    <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen(!open)}
      className={`grid h-10 w-10 place-items-center rounded-xl text-[#C2CDD8] hover:bg-[#263344] hover:text-[#E6EDF3] ${open ? "bg-[#263344]" : ""} ${dark.focus}`}>
      <MoreHorizontal aria-hidden className="h-5 w-5" />
    </button>
    {open && <div role="menu" className="absolute right-0 z-40 mt-1 min-w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-[#2F3D4C] bg-[#202B38] p-1 shadow-2xl shadow-black/40">
      {items.map(item => <button key={item.label} type="button" role="menuitem" onClick={() => { setOpen(false); item.onSelect(); }}
        className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold ${item.danger ? "text-[#F4A3A3] hover:bg-rose-500/10" : "text-[#E6EDF3] hover:bg-[#263344]"} ${dark.focus}`}>{item.label}{item.hint && <span className="mt-0.5 block text-xs font-normal text-[#9FB0C2]">{item.hint}</span>}</button>)}
    </div>}
  </div>;
}
