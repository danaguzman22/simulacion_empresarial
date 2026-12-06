"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type SectionTab = { href: string; label: string; badge?: number };

// D-44: the section menu every area uses (same look as the game tabs). One section per screen.
// #128: tone "panel" is the dark neutral look of the Master's screens (filled active tab, bordered idle ones).
// #165: wrap puts the tabs in more than one row when they do not fit (all visible, none cut in half).
export function SectionTabs({ label, tabs, tone, wrap = false }: { label: string; tabs: SectionTab[]; tone?: "panel"; wrap?: boolean }) {
  const pathname = usePathname();
  const panel = tone === "panel";
  return <nav aria-label={label} className="mt-6 overflow-x-auto">
    <ul className={`flex gap-2 ${wrap ? "flex-wrap" : "min-w-max"} ${panel ? "pb-1" : "border-b border-white/10 pb-2"}`}>
      {tabs.map(tab => {
        const active = pathname === tab.href;
        return <li key={tab.href}>
          <Link href={tab.href} aria-current={active ? "page" : undefined}
            className={panel
              ? `flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-[#7DD3FC] ${active ? "bg-[#38BDF8] text-[#0B1620]" : "border border-[#2F3D4C] text-[#9FB0C2] hover:bg-[#263344] hover:text-[#E6EDF3]"}`
              : `flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-sky-400 ${active ? "bg-sky-300 text-slate-950" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}>
            {tab.label}
            {tab.badge ? <span className={`rounded-full px-2 text-xs ${active ? "bg-slate-950 text-sky-200" : "bg-amber-400 text-slate-950"}`}>{tab.badge}</span> : null}
          </Link>
        </li>;
      })}
    </ul>
  </nav>;
}
