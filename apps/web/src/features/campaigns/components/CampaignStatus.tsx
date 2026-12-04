import { dark } from "@/components/shared/dark-theme";
import type { findCampaignsByCompany } from "../repositories/campaign.repository";

type Status = Awaited<ReturnType<typeof findCampaignsByCompany>>[number]["status"];

const statusLabels: Record<Status, string> = {
  draft: "Borrador",
  active: "Activa",
  completed: "Completada",
  archived: "Archivada",
};

// #128: a status tag in the dark neutral theme (green active, amber draft, gray closed).
const statusTones: Record<Status, keyof typeof dark.status> = { draft: "draft", active: "active", completed: "completed", archived: "completed" };

export function CampaignStatus({ status }: { status: Status }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-black ${dark.status[statusTones[status]]}`}>
      {statusLabels[status]}
    </span>
  );
}
