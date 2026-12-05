import Link from "next/link";
import { dark } from "@/components/shared/dark-theme";
import { getStudentGames } from "@/features/students/application/student-access";
import { firstName, gameCard } from "@/features/students/domain/portal";
import { pendingGameTitle, pendingPeriodText } from "@/features/students/domain/pending-game";
import { StudentRefresh } from "@/features/students/components/StudentRefresh";
import { getSession } from "@/features/session/application/get-session";
export const dynamic = "force-dynamic";

// Pilot front (#37, #40): "Mis partidas". Greeting, one card per game with its colored status, company, campaign,
// the department and one big button (Ingresar / Ver resultado; "Todavía no empezó" before Start).
export default async function StudentPage() {
  const [games, session] = await Promise.all([getStudentGames(), getSession()]);
  const member = !!session?.active;
  return <>
    <section className="px-1 pt-1">
      {session?.active && <p className={`text-[11px] font-semibold uppercase tracking-[0.25em] ${dark.muted}`}>{session.active.name}</p>}
      <h1 className="mt-1 text-3xl font-extrabold md:text-4xl">Hola, {firstName(session?.name ?? "")}</h1>
      <p className={`text-sm font-semibold ${dark.muted}`}>Tu espacio de simulación</p>
    </section>
    <h2 className="mt-7 px-1 text-lg font-extrabold">Mis partidas</h2>
    {!games.length && <p className={`${dark.card} mt-3 p-5 ${dark.soft}`}>{member
      ? "Ya sos miembro de la institución: todavía no tenés partidas asignadas. Compartí tu correo registrado con quien dirige la campaña."
      : <>Todavía no pertenecés a ninguna institución. <Link href="/instituciones/unirme" className="font-bold text-[#7DD3FC] underline">Solicitá acceso</Link> y, cuando te aprueben, te van a sumar a una campaña.</>}</p>}
    <ul className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {games.map(g => { const view = gameCard(g.status), period = pendingPeriodText(g);
        return <li key={g.id} className={`${dark.card} flex flex-col p-5`}>
          <span className={`w-fit rounded-full px-3 py-1 text-xs font-black ${dark.status[view.tone]}`}>{view.label}</span>
          <h3 className="mt-3 text-lg font-extrabold leading-tight">{g.name}</h3>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex gap-2"><dt className={`w-32 shrink-0 font-semibold ${dark.muted}`}>Empresa</dt><dd>{g.company}</dd></div>
            <div className="flex gap-2"><dt className={`w-32 shrink-0 font-semibold ${dark.muted}`}>Campaña</dt><dd>{g.campaign}</dd></div>
            {g.department && <div className="flex gap-2"><dt className={`w-32 shrink-0 font-semibold ${dark.muted}`}>Tu departamento</dt><dd className="font-bold">{g.department}</dd></div>}
          </dl>
          {view.action.kind === "pending" && <p className={`mt-3 text-sm ${dark.muted}`}>{pendingGameTitle}. Tu ficha va a estar disponible cuando la partida empiece.{period && <span className="mt-1 block">{period}</span>}</p>}
          <div className="mt-auto pt-4">
            {(view.action.kind === "enter" || view.action.kind === "result") && <Link href={`/alumno/partidas/${g.id}/${view.action.tab}`}
              className={`flex min-h-12 items-center justify-center rounded-xl text-base font-black ${dark.focus} ${view.action.kind === "enter" ? dark.primary : dark.secondary}`}>{view.action.label}</Link>}
            {view.action.kind === "pending" && <p className={`flex min-h-12 items-center justify-center rounded-xl text-sm font-bold ${dark.quiet}`}>Todavía no empezó</p>}
          </div>
        </li>; })}
    </ul>
    <StudentRefresh />
  </>;
}
