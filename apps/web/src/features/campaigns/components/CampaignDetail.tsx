import type { ReactNode } from "react";
import { dark } from "@/components/shared/dark-theme";
import { RouteBar } from "@/components/shared/RouteBar";
import type { getCampaignDetail } from "../application/get-campaign-detail";
import { CampaignStatus } from "./CampaignStatus";

type DetailResult = Extract<
  Awaited<ReturnType<typeof getCampaignDetail>>,
  { status: "found" }
>;

type CampaignDetailProps = Pick<DetailResult, "campaign" | "canReturnToCompany"> & {
  children?: ReactNode;
  nav?: ReactNode;
};

// #128: the campaign in the dark neutral theme: route with "←", a compact header (status, name, description,
// company and creation date) and its sections.
export function CampaignDetail({
  campaign,
  canReturnToCompany,
  children,
  nav,
}: CampaignDetailProps) {
  return (
    <main className={`min-h-screen font-sans ${dark.page}`}>
      <div className="mx-auto max-w-6xl px-4 py-5">
        {/* D-44: the route on top; the company is a link only for whoever can open its page (its owner). */}
        <RouteBar items={[{ label: "Panel", href: "/master" }, { label: campaign.companyName, href: canReturnToCompany ? `/master/empresas/${campaign.companyId}` : undefined }, { label: campaign.name }]} />

        <article className={`${dark.card} mt-4 p-5`}>
          <header>
            <p className={`break-words text-[11px] font-semibold uppercase tracking-[0.25em] ${dark.muted}`}>Campaña · {campaign.companyName}</p>
            <h1 className="mt-1 break-words text-2xl font-extrabold md:text-3xl">{campaign.name}</h1>
          </header>

          <p className={`mt-2 max-w-2xl whitespace-pre-wrap break-words text-sm leading-6 ${dark.soft}`}>
            {campaign.description || "Sin descripción."}
          </p>

          <dl className={`mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm ${dark.muted}`}>
            <div className="flex items-center gap-2"><dt className="sr-only">Estado</dt><dd><CampaignStatus status={campaign.status} /></dd></div>
            <div className="flex items-center gap-1.5">
              <dt>Creada</dt>
              <dd className={dark.soft}>
                <time dateTime={campaign.createdAt.toISOString()}>
                  {campaign.createdAt.toLocaleDateString("es-AR", {
                    timeZone: "America/Argentina/Buenos_Aires",
                  })}
                </time>
              </dd>
            </div>
          </dl>
        </article>

        {nav}
        {children}
      </div>
    </main>
  );
}
