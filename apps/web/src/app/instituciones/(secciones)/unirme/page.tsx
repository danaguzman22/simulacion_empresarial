import Link from "next/link";
import { dark } from "@/components/shared/dark-theme";
import { EmptyState } from "@/components/shared/EmptyState";
import { getMyInstitutions } from "@/features/institutions/application/get-institutions";
import { InstitutionForm } from "@/features/institutions/components/InstitutionForm";
import { requestSentMessage } from "@/features/institutions/domain/institution";

export const dynamic = "force-dynamic";

// Search an institution and ask to join. Pending or rejected registrations are not institutions: never listed (D-41).
// #165: dark neutral theme, a hint under the search and, without a search, the institutions in NEXUS (first 30).
export default async function JoinPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams, search = q.trim().slice(0, 160), data = await getMyInstitutions(search, true);
  const searching = search.length >= 2;
  return <>
    <form className="flex flex-wrap items-end gap-3">
      <label className="min-w-0 flex-1 text-sm font-semibold text-[#C2CDD8]">Buscar institución
        <input name="q" minLength={2} maxLength={160} defaultValue={search} placeholder="Nombre de la institución" className="mt-1.5 block min-h-11 w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] px-4 text-[#E6EDF3] outline-none placeholder:text-[#5B6B7D] focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25" />
      </label>
      <button className={`min-h-11 rounded-xl px-5 text-sm font-bold ${dark.secondary} ${dark.focus}`}>Buscar</button>
    </form>
    <p className={`mt-2 text-sm ${dark.muted}`}>Buscá la institución que te indicó quien organiza la simulación.</p>
    {searching && !data.results.length && <div className="mt-4"><EmptyState tone="dark" title={`No encontramos instituciones que coincidan con «${search}».`} hint="Revisá cómo lo escribiste o" action={{ href: "/instituciones/registrar", label: "registrá tu institución" }} /></div>}
    {data.results.length > 0 && <h2 className={`mt-6 text-sm font-bold uppercase tracking-wider ${dark.muted}`}>{searching ? "Resultados" : "Instituciones en NEXUS"}</h2>}
    {data.results.map(i => <article key={i.id} className={`${dark.card} mt-3 p-4`}><h3 className="font-bold">{i.name}{i.locality && <span className={`font-normal ${dark.muted}`}> · {i.locality}</span>}</h3>
      {data.memberships.some(m => m.id === i.id && m.status === "active") ? <p className={`mt-1 text-sm ${dark.muted}`}>Ya sos miembro.</p>
        : data.requests.some(r => r.institutionId === i.id && r.status === "pending") ? <p className="mt-2 rounded-xl border border-[#1F6B49] bg-[#153328] px-4 py-3 text-sm text-[#B7F0D0]">{requestSentMessage}</p>
        : <InstitutionForm institutionId={i.id} kind="request" />}
    </article>)}
    {/* #176: registering an institution is rare for a participant: a small link at the end instead of a tab. */}
    <p className={`mt-8 text-xs ${dark.muted}`}>¿Tu institución todavía no está en NEXUS? <Link href="/instituciones/registrar" className="font-semibold text-[#7DD3FC] hover:underline">Registrala</Link>.</p>
  </>;
}
