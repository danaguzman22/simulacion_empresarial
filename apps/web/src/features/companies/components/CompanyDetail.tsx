import type { ReactNode } from "react";
import { dark } from "@/components/shared/dark-theme";
import { RouteBar } from "@/components/shared/RouteBar";

type CompanyDetailProps = {
  children?: ReactNode;
  nav?: ReactNode;
  company: {
    institutionId: string | null;
    name: string;
  };
};

// #128: the company in the dark neutral theme: route with "←", a compact header and its sections.
export function CompanyDetail({
  company,
  children,
  nav,
}: CompanyDetailProps) {
  return (
    <main className={`min-h-screen font-sans ${dark.page}`}>
      <div className="mx-auto max-w-6xl px-4 py-5">
        <RouteBar items={[{ label: "Panel", href: "/master" }, { label: company.name }]} />

        <article className={`${dark.card} mt-4 p-5`}>
          <header>
            <p className={`text-[11px] font-semibold uppercase tracking-[0.25em] ${dark.muted}`}>Empresa simulada</p>
            <h1 className="mt-1 break-words text-2xl font-extrabold md:text-3xl">{company.name}</h1>
          </header>

          {!company.institutionId && <p className="mt-3 text-sm text-[#FDBA74]">Pendiente de vinculación institucional. El acceso legado conserva las simulaciones existentes; no admite nuevas campañas ni asignaciones de participantes.</p>}
        </article>
        {nav}
        {children}
      </div>
    </main>
  );
}
