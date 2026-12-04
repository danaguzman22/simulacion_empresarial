import Link from "next/link";
import { campaignRoleLabels, type CampaignRole } from "../domain/campaign-roles";

type SharedCampaign = { id: string; name: string; companyName: string; institutionName: string | null; role: CampaignRole };

// #9: "Campañas donde participo" in the Panel, with the company, the institution and the person's role.
export function SharedCampaigns({ campaigns }: { campaigns: SharedCampaign[] }) {
  return <section aria-label="Campañas donde participo">
    <div className="mb-5 flex items-end justify-between">
      <div>
        <p className="text-xs font-black uppercase tracking-widest text-sky-400">Con otros docentes</p>
        <h2 className="mt-2 text-2xl font-black">Campañas donde participo</h2>
      </div>
      <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-bold text-slate-400">{campaigns.length}</span>
    </div>
    <ul className="grid gap-4 md:grid-cols-2">
      {campaigns.map(campaign => <li key={campaign.id}>
        <Link href={`/master/campanas/${campaign.id}`} className="block h-full rounded-3xl border border-white/10 bg-white/[0.05] p-5 transition hover:border-white/20 hover:bg-white/[0.07] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400">
          <p className="text-[10px] font-black uppercase tracking-widest text-sky-400">{campaignRoleLabels[campaign.role]}</p>
          <h3 className="mt-2 text-xl font-black text-white">{campaign.name}</h3>
          <p className="mt-2 text-sm text-slate-400">{campaign.companyName}{campaign.institutionName && ` · ${campaign.institutionName}`}</p>
        </Link>
      </li>)}
    </ul>
  </section>;
}
