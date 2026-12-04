"use client";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { gameTabLabels, type GameTab } from "../domain/game-tabs";

export function GameTabs({ gameId, tabs, defaultTab, complete, notes }: { gameId: string; tabs: GameTab[]; defaultTab: GameTab; complete?: Partial<Record<GameTab, boolean>>; notes?: Partial<Record<GameTab, string>> }) {
  const segment = useSelectedLayoutSegment();
  const current = segment ?? defaultTab;
  return <nav aria-label="Secciones de la partida" className="mt-6 overflow-x-auto">
    <ul className="flex min-w-max gap-2 pb-1">
      {tabs.map(tab => {
        const active = tab === current, done = complete?.[tab], note = notes?.[tab];
        return <li key={tab}>
          <Link href={`/master/partidas/${gameId}/${tab}`} aria-current={active ? "page" : undefined}
            className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-[#7DD3FC] ${active ? "bg-[#38BDF8] text-[#0B1620]" : "border border-[#2F3D4C] text-[#9FB0C2] hover:bg-[#263344] hover:text-[#E6EDF3]"}`}>
            {gameTabLabels[tab]}
            {done && <span aria-label="completa" className={active ? "text-emerald-800" : "text-emerald-300"}>✓</span>}
            {!done && note && <span className={`text-xs font-normal ${active ? "text-[#0B1620]" : "text-[#9FB0C2]"}`}>{note}</span>}
          </Link>
        </li>;
      })}
    </ul>
  </nav>;
}
