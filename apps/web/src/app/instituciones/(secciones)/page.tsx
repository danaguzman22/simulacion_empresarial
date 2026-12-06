import Link from "next/link";
import { dark } from "@/components/shared/dark-theme";
import { EmptyState } from "@/components/shared/EmptyState";
import { getMyInstitutions } from "@/features/institutions/application/get-institutions";

export const dynamic = "force-dynamic";

// The institutions the person belongs to. Only admins open the institution detail (#72). #165: dark neutral theme.
export default async function MyInstitutionsPage() {
  const data = await getMyInstitutions("");
  if (!data.memberships.length) return <EmptyState tone="dark" title="Todavía no pertenecés a ninguna institución." hint="Buscá la tuya y pedí acceso en" action={{ href: "/instituciones/unirme", label: "Unirme" }} />;
  return <ul className="space-y-3">{data.memberships.map(m => <li key={m.id} className={`${dark.card} p-4`}>
    {m.status === "active"
      ? (m.role === "admin" ? <Link href={`/instituciones/${m.id}`} className={`rounded font-semibold text-[#7DD3FC] hover:underline ${dark.focus}`}>{m.name}</Link> : <span className="font-semibold">{m.name}</span>)
      : <span className={dark.muted}>{m.name} · Membresía revocada</span>}
  </li>)}</ul>;
}
