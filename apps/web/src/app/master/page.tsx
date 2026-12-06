import Link from "next/link";
import { pendingRequestsByInstitution, teachingInstitutions } from "@/features/institutions/repositories/institution.repository";
import { pendingRequestsNotice } from "@/features/institutions/domain/institution";
import { isTeacherAccount } from "@/features/auth/repositories/teacher-access.repository";
import { getActiveInstitutionId } from "@/features/session/application/get-session";
import { UserBar } from "@/features/session/components/UserBar";
import { findSharedCampaigns } from "@/features/campaigns/repositories/campaign.repository";
import { SharedCampaigns } from "@/features/campaigns/components/SharedCampaigns";
import { createCompanyNotice, panelLayout, panelView } from "@/features/companies/domain/panel";
import Image from "next/image";
import { ArrowRight, Building2, ChevronRight, Plus, UserPlus } from "lucide-react";
import { dark } from "@/components/shared/dark-theme";
import {
  redirect,
} from "next/navigation";

import {
  getAuthenticatedUserId,
} from "@/features/auth/application/get-authenticated-user-id";

import {
  listMasterCompanies,
} from "@/features/companies/application/list-master-companies";

import {
  CreateCompanyForm,
} from "@/features/companies/components/CreateCompanyForm";

export const dynamic =
  "force-dynamic";

export default async function MasterPage({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const userId =
    await getAuthenticatedUserId();

  if (!userId) {
    redirect("/login/master");
  }

  // D-31: entering through the administrative door does not grant permissions; without them, a notice.
  if (!await isTeacherAccount(userId)) {
    return <><UserBar area="participant" /><main className="min-h-screen bg-slate-950 px-5 py-8 text-white"><div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-3xl font-black">Acceso administrativo</h1>
      <p className="text-slate-300">Tu cuenta no tiene permisos administrativos en tu institución activa ni en otra. Los da un administrador de la institución.</p>
      <Link href="/alumno" className="inline-block text-sky-300 hover:underline">Ir a mis partidas</Link>
    </div></main></>;
  }
  // #72: everything in the panel belongs to the active institution (D-32, D-39).
  const activeInstitution = await getActiveInstitutionId();
  const institutions = (await teachingInstitutions(userId)).filter(i => i.id === activeInstitution);
  const companies = await listMasterCompanies(userId, activeInstitution);
  // #9: campaigns where the person has a role in someone else's company, and the form only for whoever can create.
  const shared = await findSharedCampaigns(userId, activeInstitution);
  const layout = panelLayout({ canCreate: institutions.length > 0, companies: companies.length, shared: shared.length });
  // Pilot front: sober Panel in the dark neutral theme, with tabs when there is more than one section.
  const view = panelView(layout, (await searchParams).vista);
  // #170: pending access requests of every institution the person administers, with a direct link to them.
  const pending = pendingRequestsNotice(await pendingRequestsByInstitution(userId));
  const tabLabels = { campanas: ["Campañas donde participo", shared.length], empresas: ["Mis empresas", companies.length] } as const;

  return <div className={`min-h-screen font-sans ${dark.page}`}>
    <header className={`border-b ${dark.bar}`}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5">
        <div className="flex items-center gap-4"><Image src="/dashboard/logo-claro.webp" alt="NEXUS · Panel" width={1200} height={405} className="h-auto w-[112px] md:w-[136px]" priority />
          <span className={`hidden rounded-full border border-[#2F3D4C] px-3 py-1 text-xs font-bold sm:inline ${dark.muted}`}>Panel</span></div>
        <UserBar area="panel" inline />
      </div>
    </header>
    <main className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="text-3xl font-extrabold">Panel</h1>
      <p className={`text-sm ${dark.muted}`}>Tus empresas simuladas y las campañas donde participás.</p>
      {pending && <section aria-label="Solicitudes de acceso" className="mt-5 flex flex-col gap-3 rounded-2xl border border-[#7A4A16] bg-[#3A2A17]/50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-3 font-bold text-[#FDBA74]"><UserPlus aria-hidden className="h-5 w-5 shrink-0" />{pending.text}</p>
        <ul className="flex flex-wrap gap-2">{pending.links.map(link => <li key={link.href}><Link href={link.href} className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold ${dark.secondary} ${dark.focus}`}>{link.label}<ArrowRight aria-hidden className="h-4 w-4" /></Link></li>)}</ul>
      </section>}
      {view.tabs.length > 1 && <nav aria-label="Secciones del panel" className="mt-5 grid gap-2 sm:flex">
        {view.tabs.map(tab => <Link key={tab} href={`/master?vista=${tab}`} aria-current={tab === view.current ? "page" : undefined}
          className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-bold ${dark.focus} ${tab === view.current ? dark.tabActive : `border border-[#2F3D4C] ${dark.tabIdle}`}`}>
          {tabLabels[tab][0]}<span className={`rounded-full px-2 py-0.5 text-xs ${tab === view.current ? "bg-[#0B1620]/15" : "bg-[#2A3441]"}`}>{tabLabels[tab][1]}</span></Link>)}
      </nav>}
      {view.current === "campanas" && layout.shared && <section className="mt-5"><SharedCampaigns campaigns={shared} /></section>}
      {view.current === "empresas" && layout.companies && <section className="relative mt-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-extrabold">Mis empresas</h2>
          {layout.createForm && <details className="group w-full sm:w-auto">
            <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold ${dark.primary} ${dark.focus}`}><Plus aria-hidden className="h-4 w-4" />Crear empresa</summary>
            <div className={`${dark.card} mt-3 p-5 sm:absolute sm:right-4 sm:z-20 sm:w-[26rem]`}><CreateCompanyForm institutions={institutions} /></div>
          </details>}
        </div>
        {companies.length === 0 ? <p className={`${dark.card} mt-3 p-5 ${dark.soft}`}>Todavía no hay empresas. Creá la primera empresa ficticia para empezar una simulación.</p>
          : <ul className="mt-3 grid gap-3 md:grid-cols-2">{companies.map(company => <li key={company.id}>
            <Link href={`/master/empresas/${company.id}`} className={`${dark.card} flex items-center gap-4 p-4 hover:bg-[#263344] ${dark.focus}`}>
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#2A3441] ${dark.muted}`}><Building2 aria-hidden className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1"><h3 className="truncate font-extrabold">{company.name}</h3>
                <p className={`truncate text-sm ${dark.muted}`}>{!company.institutionId ? "Pendiente de vinculación institucional" : company.description || "Empresa simulada"}</p></div>
              <ChevronRight aria-hidden className="h-5 w-5 text-[#9FB0C2]" /></Link></li>)}</ul>}
      </section>}
      {layout.createNotice && <p className={`${dark.card} mt-6 p-4 text-sm ${dark.soft}`}>{createCompanyNotice}</p>}
    </main>
  </div>;
}
