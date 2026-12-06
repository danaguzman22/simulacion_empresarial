import type { ReactNode } from "react";
import { AppBar } from "@/components/shared/AppBar";
import { AreaShell } from "@/components/shared/AreaShell";
import { getStudentGames } from "@/features/students/application/student-access";
import { defaultPortalGame } from "@/features/students/domain/portal";
import { ParticipantNav } from "@/features/students/components/ParticipantNav";
import { isTeacherAccount } from "@/features/auth/repositories/teacher-access.repository";
import { getSession } from "@/features/session/application/get-session";

export const dynamic = "force-dynamic";

// D-44: "Mis instituciones" as an area with its sections (one per screen). #165: dark neutral theme, logo bar.
// #176: the participant's bottom bar on the phone too, so they never get lost; only for participants: staff accounts
// (the same rule as the home page's "Ir a mi panel": teachers, institution admins, campaign roles or own companies)
// and NEXUS admins do not see it; "Registrar institución" leaves the tabs
// (a participant of the pilot does not need it): it is a small link at the end of "Unirme".
export default async function MyInstitutionsLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  const participant = !!session && !session.nexusAdmin && !await isTeacherAccount(session.userId);
  return <AreaShell tone="dark" header={<AppBar area="admin" />} bottomNav={participant ? <ParticipantNav placement="bottom" defaultGameId={defaultPortalGame(await getStudentGames())} /> : undefined}
    title="Mis instituciones" tabsLabel="Secciones de Mis instituciones" tabs={[
    { href: "/instituciones", label: "Mis instituciones" },
    { href: "/instituciones/unirme", label: "Unirme" },
    { href: "/instituciones/solicitudes", label: "Mis solicitudes" },
  ]}>{children}</AreaShell>;
}
