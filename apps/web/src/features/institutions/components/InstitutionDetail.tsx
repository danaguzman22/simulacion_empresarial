import Link from "next/link";
import type { readInstitution } from "../repositories/institution.repository";
import { InstitutionForm } from "./InstitutionForm";
import { RouteBar } from "@/components/shared/RouteBar";
import { dark } from "@/components/shared/dark-theme";
import { ContactList, type ContactRow } from "@/features/nexus/components/InstitutionDetails";
import { dateTime } from "@/features/nexus/domain/format";
import type { InstitutionSection } from "../domain/institution";
const roleNames = { admin: "Administrador", teacher: "Docente", member: "Miembro" };

// #170: the institution detail for its admins, in the dark neutral theme, one section per screen (D-44) with tabs that
// wrap on the phone. "Solicitudes" comes first: approving or rejecting is the daily task, with both buttons visible.
export function InstitutionDetail({ data, contacts, section }: { data: Awaited<ReturnType<typeof readInstitution>>; contacts?: ContactRow[] | null; section: InstitutionSection }) {
  const base = `/instituciones/${data.institution.id}`;
  const tabs: { key: InstitutionSection; label: string; count?: number }[] = [
    { key: "solicitudes", label: "Solicitudes", count: data.requests.length },
    { key: "miembros", label: "Miembros", count: data.members.length },
    { key: "contactos", label: "Contactos" },
    ...(data.legacyCompanies.length ? [{ key: "empresas" as const, label: "Empresas por vincular", count: data.legacyCompanies.length }] : []),
  ];
  return <main className="mx-auto max-w-6xl px-4 py-6">
    <RouteBar items={[{ label: "Mis instituciones", href: "/instituciones" }, { label: data.institution.name }]} />
    <h1 className="mt-5 text-3xl font-extrabold">{data.institution.name}</h1>
    <p className={`mt-2 text-sm ${dark.muted}`}>Administradores: <span className={dark.soft}>{data.admins.map(a => a.name).join(", ")}</span></p>
    {!data.canManage && <p className={`mt-5 ${dark.soft}`}>Tu membresía no asigna automáticamente partidas ni permisos de campaña. El Master debe asignarte una ficha.</p>}
    {data.canManage && <>
      <nav aria-label="Secciones de la institución" className="mt-6">
        <ul className="flex flex-wrap gap-2">{tabs.map(tab => <li key={tab.key}>
          <Link href={`${base}?seccion=${tab.key}`} aria-current={tab.key === section ? "page" : undefined}
            className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-bold transition ${dark.focus} ${tab.key === section ? dark.tabActive : `border border-[#2F3D4C] ${dark.tabIdle}`}`}>
            {tab.label}{tab.count !== undefined && <span className={`rounded-full px-2 py-0.5 text-xs ${tab.key === section ? "bg-[#0B1620]/15" : tab.key === "solicitudes" && tab.count ? "bg-[#3A2A17] text-[#FDBA74]" : "bg-[#2A3441]"}`}>{tab.count}</span>}
          </Link></li>)}</ul>
      </nav>

      {section === "solicitudes" && <section className="mt-6" aria-label="Solicitudes pendientes">
        {!data.requests.length && <p className={`${dark.card} p-5 ${dark.soft}`}>Sin solicitudes pendientes. Cuando alguien pida acceso a la institución, aparece acá.</p>}
        <ul className="space-y-3">{data.requests.map(r => <li key={r.id} className={`${dark.card} p-4 sm:p-5`}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="text-lg font-extrabold">{r.name}</h2>
            <time className={`text-xs ${dark.muted}`} dateTime={new Date(r.requested_at).toISOString()}>{dateTime(new Date(r.requested_at))}</time>
          </div>
          <p className={`text-sm ${dark.soft} [overflow-wrap:anywhere]`}>{r.email}</p>
          {r.message && <p className={`mt-3 whitespace-pre-wrap rounded-xl bg-[#121A24] px-4 py-3 text-sm ${dark.soft}`}>{r.message}</p>}
          <InstitutionForm institutionId={data.institution.id} kind="resolve" entityId={r.id} entityName={r.name} />
        </li>)}</ul>
      </section>}

      {section === "miembros" && <section className="mt-6" aria-label="Miembros">
        <p className={`text-sm ${dark.muted}`}>Habilitar creación de empresas no modifica los roles de campañas existentes.</p>
        <ul className="mt-3 space-y-3">{data.members.map(m => <li key={m.id} className={`${dark.card} p-4`}>
          <h2 className="font-bold">{m.name} <span className={`font-normal ${dark.muted}`}>· {roleNames[m.role]} · {m.status === "active" ? "Vigente" : "Revocada"}</span></h2>
          {m.role !== "admin" && m.status === "active" && <InstitutionForm key={`${m.id}-${m.revision}`} institutionId={data.institution.id} kind="member" entityId={m.id} revision={m.revision} role={m.role} />}
        </li>)}</ul>
      </section>}

      {/* #6 (D-41): private contacts, only for the admins of this institution. */}
      {section === "contactos" && <section className="mt-6" aria-label="Contactos">{contacts ? <ContactList contacts={contacts} tone="dark" /> : <p className={dark.muted}>Sin contactos cargados.</p>}</section>}

      {section === "empresas" && data.legacyCompanies.length > 0 && <section className="mt-6" aria-label="Empresas por vincular">
        <p className={`text-sm ${dark.soft}`}>Las creaste antes de que existieran las instituciones y todavía no pertenecen a ninguna. Sus partidas siguen funcionando, pero no se pueden sumar participantes ni cambiar departamentos hasta vincularlas.</p>
        <p className="mt-2 text-sm text-[#FDBA74]">Para vincular una a esta institución, primero aprobá acá a todas las personas que ya participan en ella: Masters, Co-Masters, Observadores y participantes asignados. NEXUS no aprueba a nadie automáticamente.</p>
        <ul className="mt-3 space-y-3">{data.legacyCompanies.map(c => <li key={c.id} className={`${dark.card} p-4`}><h2 className="font-bold">{c.name}</h2><InstitutionForm institutionId={data.institution.id} kind="link" entityId={c.id} /></li>)}</ul>
      </section>}
    </>}
  </main>;
}
