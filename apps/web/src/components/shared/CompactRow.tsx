"use client";
import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { dark } from "./dark-theme";
import { RowMenu } from "./RowMenu";

// A panel that unfolds under the row: a form (edit, delete…) or details. menu: false keeps it out of the "⋯" menu
// (for instance the read-only details that open when tapping the row).
export type RowPanel = { key: string; label: string; content: ReactNode; danger?: boolean; menu?: boolean };

// #174: one compact row per element (KPIs, Metas, Reglas): the essentials in view, the actions in "⋯". Tapping the
// row unfolds the first panel (usually the edit form); it folds again with the same row or "Contraer".
export function CompactRow({ title, meta, aside, panels, menuLabel, tone }: { title: ReactNode; meta?: ReactNode; aside?: ReactNode; panels: RowPanel[]; menuLabel: string; tone?: "muted" }) {
  const [open, setOpen] = useState<string | null>(null);
  const current = panels.find(p => p.key === open);
  const toggle = panels.length ? () => setOpen(open ? null : panels[0].key) : undefined;
  return <li className={`rounded-2xl border border-[#2F3D4C] ${tone === "muted" ? "bg-[#1A2430]" : "bg-[#202B38]"}`}>
    <div className="flex items-center gap-2 p-2 pl-3 sm:gap-3 sm:pl-4">
      <button type="button" onClick={toggle} disabled={!toggle} aria-expanded={toggle ? Boolean(open) : undefined}
        className={`flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg text-left disabled:cursor-default ${dark.focus}`}>
        {toggle && <ChevronRight aria-hidden className={`h-4 w-4 shrink-0 text-[#9FB0C2] transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`} />}
        <span className="min-w-0"><span className="block truncate font-bold">{title}</span>{meta && <span className={`block truncate text-xs ${dark.muted}`}>{meta}</span>}</span>
      </button>
      {aside}
      <RowMenu label={menuLabel} items={panels.filter(p => p.menu !== false).map(p => ({ label: p.label, danger: p.danger, onSelect: () => setOpen(p.key) }))} />
    </div>
    {current && <div className="border-t border-[#2F3D4C] px-4 pb-4 pt-3">
      <div className="flex items-center justify-between gap-3">
        <p className={`text-xs font-bold uppercase tracking-wider ${current.danger ? "text-[#F4A3A3]" : dark.muted}`}>{current.label}</p>
        <button type="button" onClick={() => setOpen(null)} className={`rounded text-sm font-semibold text-[#7DD3FC] hover:underline ${dark.focus}`}>Contraer</button>
      </div>
      {current.content}
    </div>}
  </li>;
}
