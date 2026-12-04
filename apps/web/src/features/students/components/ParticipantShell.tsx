import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { dark } from "@/components/shared/dark-theme";
import { UserBar } from "@/features/session/components/UserBar";
import { ParticipantNav } from "./ParticipantNav";

// Pilot front (#37 / #40): the participant's area in the dark neutral theme. Top bar with the light logo, the tabs
// (PC) and the user menu; fixed bottom bar on the phone. The dashboard keeps its own look inside it.
export function ParticipantShell({ children, defaultGameId }: { children: ReactNode; defaultGameId: string | null }) {
  return <div className={`min-h-screen font-sans ${dark.page}`}>
    <header className={`sticky top-0 z-30 border-b backdrop-blur ${dark.bar}`}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5">
        <Link href="/alumno" className={`rounded ${dark.focus}`}><Image src="/dashboard/logo-claro.webp" alt="NEXUS · Mis partidas" width={1200} height={405} className="h-auto w-[112px] md:w-[136px]" priority /></Link>
        <ParticipantNav placement="top" defaultGameId={defaultGameId} />
        <UserBar area="participant" inline />
      </div>
    </header>
    <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 md:pb-10">{children}</main>
    <ParticipantNav placement="bottom" defaultGameId={defaultGameId} />
  </div>;
}
