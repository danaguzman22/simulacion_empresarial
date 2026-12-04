import Image from "next/image";
import Link from "next/link";
import type { CampaignRole } from "@/features/session/domain/session";
import { UserBar } from "@/features/session/components/UserBar";
import { dark } from "./dark-theme";

// #128: top bar of the Master's inner screens, the same as the Panel's: light logo (back to the Panel), the "Panel"
// tag and the user menu with the role in the campaign of the screen.
export function PanelBar({ campaignRole = null }: { campaignRole?: CampaignRole | null }) {
  return <header className={`border-b ${dark.bar} text-[#E6EDF3]`}>
    <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5">
      <div className="flex items-center gap-4">
        <Link href="/master" className={`rounded ${dark.focus}`}><Image src="/dashboard/logo-claro.webp" alt="NEXUS · Panel" width={1200} height={405} loading="eager" className="h-auto w-[112px] md:w-[136px]" /></Link>
        <span className={`hidden rounded-full border border-[#2F3D4C] px-3 py-1 text-xs font-bold sm:inline ${dark.muted}`}>Panel</span>
      </div>
      <UserBar area="panel" campaignRole={campaignRole} inline />
    </div>
  </header>;
}
