import type { findCampaignsByCompany } from "../repositories/campaign.repository";
import Link from "next/link";
import { CampaignStatus } from "./CampaignStatus";

export type CampaignListItem =
  Awaited<ReturnType<typeof findCampaignsByCompany>>[number];

export function CampaignList({ campaigns }: { campaigns: CampaignListItem[] }) {
  if (campaigns.length === 0) {
    return (
      <p className="rounded-3xl border border-dashed border-[#2F3D4C] p-10 text-center text-sm text-[#9FB0C2]">
        Esta empresa todavía no tiene campañas. Se crean con «Crear campaña».
      </p>
    );
  }

  return (
    <ul className="space-y-4">
      {campaigns.map((campaign) => (
        <li key={campaign.id}>
          <Link
            href={`/master/campanas/${campaign.id}`}
            className="block rounded-3xl border border-[#2F3D4C] bg-[#202B38] p-5 transition hover:border-[#2F3D4C] hover:bg-[#263344] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7DD3FC]"
          >
          <CampaignStatus status={campaign.status} />
          <h3 className="mt-2 break-words text-xl font-black text-[#E6EDF3]">
            {campaign.name}
          </h3>
          {campaign.description && (
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-[#9FB0C2]">
              {campaign.description}
            </p>
          )}
          <span className="mt-4 block text-xs font-black uppercase tracking-widest text-[#7DD3FC]">
            Abrir campaña →
          </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
