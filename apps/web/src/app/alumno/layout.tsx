import type { ReactNode } from "react";
import { getStudentGames } from "@/features/students/application/student-access";
import { defaultPortalGame } from "@/features/students/domain/portal";
import { ParticipantShell } from "@/features/students/components/ParticipantShell";

// #72 / pilot front (#37, #40): the participant's area (Mis partidas, Mi ficha, Dashboard, Cuenta) in the dark
// neutral theme, with the user menu, tabs on the PC and the bottom bar on the phone.
export default async function ParticipantLayout({ children }: { children: ReactNode }) {
  return <ParticipantShell defaultGameId={defaultPortalGame(await getStudentGames())}>{children}</ParticipantShell>;
}
