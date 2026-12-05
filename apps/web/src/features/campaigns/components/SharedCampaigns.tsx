import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { dark } from "@/components/shared/dark-theme";
import { campaignRoleLabels, type CampaignRole } from "../domain/campaign-roles";

type SharedCampaign = { id: string; name: string; companyName: string; institutionName: string | null; role: CampaignRole };

// #9 / pilot front: "Campañas donde participo" in the Panel, with the company, the institution and the person's role.
export function SharedCampaigns({ campaigns }: { campaigns: SharedCampaign[] }) {
  return <ul aria-label="Campañas donde participo" className="grid gap-3 md:grid-cols-2">
    {campaigns.map(campaign => <li key={campaign.id}>
      <Link href={`/master/campanas/${campaign.id}`} className={`${dark.card} flex items-center gap-4 p-4 hover:bg-[#263344] ${dark.focus}`}>
        <div className="min-w-0 flex-1">
          <span className="rounded-md bg-[#38BDF8]/15 px-2 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#7DD3FC]">{campaignRoleLabels[campaign.role]}</span>
          <h3 className="mt-2 truncate text-base font-extrabold">{campaign.name}</h3>
          <p className={`truncate text-sm ${dark.muted}`}>{campaign.companyName}{campaign.institutionName && ` · ${campaign.institutionName}`}</p>
        </div>
        <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-[#9FB0C2]" />
      </Link>
    </li>)}
  </ul>;
}
