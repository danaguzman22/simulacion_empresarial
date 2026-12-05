import Link from "next/link";
import { Plus } from "lucide-react";
import { dark } from "@/components/shared/dark-theme";
import { CampaignList, type CampaignListItem } from "./CampaignList";
import { CreateCampaignForm } from "./CreateCampaignForm";

type CompanyCampaignsProps = {
  companyId: string;
  canCreate: boolean;
  campaigns: CampaignListItem[];
};

// #128: the list first; "Crear campaña" is a button that unfolds the same form (like "Crear empresa" in the Panel).
export function CompanyCampaigns({ companyId, campaigns, canCreate }: CompanyCampaignsProps) {
  return (
    <section aria-label="Campañas de la empresa" className="relative min-w-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-3 text-lg font-extrabold">Campañas
          <span className={`rounded-full border border-[#2F3D4C] px-2.5 py-0.5 text-xs font-semibold ${dark.muted}`}>{campaigns.length}</span>
        </h2>
        {canCreate && <details className="group w-full sm:w-auto">
          <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold ${dark.primary} ${dark.focus}`}><Plus aria-hidden className="h-4 w-4" />Crear campaña</summary>
          <div className={`${dark.card} mt-3 p-5 sm:absolute sm:right-0 sm:z-20 sm:w-[26rem]`}><CreateCampaignForm companyId={companyId} /></div>
        </details>}
      </div>
      {!canCreate && <p className="mb-4 text-sm text-[#FDBA74]">Vinculá la empresa a una institución para crear nuevas campañas: <Link href={`/master/empresas/${companyId}/datos`} className="font-bold underline">ir a Datos</Link>.</p>}
      <CampaignList campaigns={campaigns} />
    </section>
  );
}
