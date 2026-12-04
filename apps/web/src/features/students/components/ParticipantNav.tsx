"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gamepad2, IdCard, LayoutDashboard, UserRound } from "lucide-react";
import { dark } from "@/components/shared/dark-theme";
import { portalHref, portalLocation, type PortalTab } from "../domain/portal";

const tabs: { tab: PortalTab; label: string; icon: typeof Gamepad2 }[] = [
  { tab: "partidas", label: "Partidas", icon: Gamepad2 }, { tab: "ficha", label: "Mi ficha", icon: IdCard },
  { tab: "dashboard", label: "Dashboard", icon: LayoutDashboard }, { tab: "cuenta", label: "Cuenta", icon: UserRound },
];

// Pilot front: the four places of the participant. PC: tabs in the top bar. Phone: fixed bottom bar (64 px targets).
// "Mi ficha" and "Dashboard" open the game on screen, or the default one; without a game they are disabled.
export function ParticipantNav({ placement, defaultGameId }: { placement: "top" | "bottom"; defaultGameId: string | null }) {
  const { active, gameId } = portalLocation(usePathname(), defaultGameId);
  if (placement === "top") return <nav aria-label="Secciones" className="hidden gap-1 md:flex">
    {tabs.map(t => { const href = portalHref(t.tab, gameId), current = t.tab === active;
      const className = `flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold ${dark.focus} ${current ? dark.tabActive : dark.tabIdle}`;
      return href ? <Link key={t.tab} href={href} aria-current={current ? "page" : undefined} className={className}><t.icon aria-hidden className="h-4 w-4" />{t.label}</Link>
        : <span key={t.tab} aria-disabled className={`${className} cursor-not-allowed opacity-40`} title="Todavía no tenés una partida en juego"><t.icon aria-hidden className="h-4 w-4" />{t.label}</span>; })}
  </nav>;
  return <nav aria-label="Secciones" className={`fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden ${dark.bar}`}>
    <ul className="grid grid-cols-4">
      {tabs.map(t => { const href = portalHref(t.tab, gameId), current = t.tab === active;
        const inner = <><span className={`grid h-8 w-12 place-items-center rounded-full ${current ? dark.tabActive : ""}`}><t.icon aria-hidden className="h-5 w-5" /></span>{t.label}</>;
        const className = `flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-bold ${dark.focus}`;
        return <li key={t.tab}>{href ? <Link href={href} aria-current={current ? "page" : undefined} className={`${className} ${current ? "text-[#7DD3FC]" : "text-[#9FB0C2]"}`}>{inner}</Link>
          : <span aria-disabled className={`${className} text-[#9FB0C2] opacity-40`}>{inner}</span>}</li>; })}
    </ul>
  </nav>;
}
