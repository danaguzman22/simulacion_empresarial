import Link from "next/link";
import { FloatingPanel } from "@/components/shared/FloatingPanel";
import { dark } from "@/components/shared/dark-theme";
import { CampaignList, type CampaignListItem } from "./CampaignList";
import { CreateCampaignForm } from "./CreateCampaignForm";

type CompanyCampaignsProps = {
  companyId: string;
  canCreate: boolean;
  campaigns: CampaignListItem[];
};

// #128: the list first; "Crear campaña" is a button. #174: it opens the shared floating panel (like every "Crear…").
export function CompanyCampaigns({ companyId, campaigns, canCreate }: CompanyCampaignsProps) {
  return (
    <section aria-label="Campañas de la empresa" className="relative min-w-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-3 text-lg font-extrabold">Campañas
          <span className={`rounded-full border border-[#2F3D4C] px-2.5 py-0.5 text-xs font-semibold ${dark.muted}`}>{campaigns.length}</span>
        </h2>
        {canCreate && <FloatingPanel label="Crear campaña"><CreateCampaignForm companyId={companyId} /></FloatingPanel>}
      </div>
      {!canCreate && <p className="mb-4 text-sm text-[#FDBA74]">Vinculá la empresa a una institución para crear nuevas campañas: <Link href={`/master/empresas/${companyId}/datos`} className="font-bold underline">ir a Datos</Link>.</p>}
      <CampaignList campaigns={campaigns} />
    </section>
  );
}
