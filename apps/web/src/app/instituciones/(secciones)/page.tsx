import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { dark } from "@/components/shared/dark-theme";
import { EmptyState } from "@/components/shared/EmptyState";
import { getMyInstitutions } from "@/features/institutions/application/get-institutions";
import { chooseInstitution } from "@/features/session/application/session-actions";

export const dynamic = "force-dynamic";
const roleNames = { admin: "Administrador", teacher: "Docente", member: "Miembro" } as const;

// The institutions the person belongs to (#165: dark neutral theme). #176: each card can be tapped: it makes that
// institution the active one (the server checks the membership, D-39) and goes to Mis partidas. Admins also get a
// small link to the institution detail (#72).
export default async function MyInstitutionsPage() {
  const data = await getMyInstitutions("");
  if (!data.memberships.length) return <EmptyState tone="dark" title="Todavía no pertenecés a ninguna institución." hint="Buscá la tuya y pedí acceso en" action={{ href: "/instituciones/unirme", label: "Unirme" }} />;
  return <ul className="grid gap-3 md:grid-cols-2">{data.memberships.map(m => <li key={m.id}>
    {m.status === "active" ? <div className={`${dark.card} overflow-hidden`}>
      <form action={chooseInstitution}>
        <input type="hidden" name="area" value="participant" />
        <input type="hidden" name="institutionId" value={m.id} />
        <button className={`flex w-full items-center gap-3 p-4 text-left hover:bg-[#263344] ${dark.focus}`}>
          <span className="min-w-0 flex-1">
            <span className="block font-bold [overflow-wrap:anywhere]">{m.name}</span>
            <span className={`block text-xs ${dark.muted}`}>{roleNames[m.role]}</span>
            <span className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-[#7DD3FC]">Ir a mis partidas <ArrowRight aria-hidden className="h-4 w-4" /></span>
          </span>
        </button>
      </form>
      {m.role === "admin" && <Link href={`/instituciones/${m.id}`} className={`block border-t border-[#2F3D4C] px-4 py-2.5 text-sm font-semibold text-[#C2CDD8] hover:bg-[#263344] hover:text-[#E6EDF3] ${dark.focus}`}>Administrar la institución</Link>}
    </div>
      : <div className={`${dark.card} p-4`}><p className={`font-semibold ${dark.muted}`}>{m.name}</p><p className={`text-xs ${dark.muted}`}>Membresía revocada</p></div>}
  </li>)}</ul>;
}
