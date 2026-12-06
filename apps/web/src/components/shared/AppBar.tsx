import Image from "next/image";
import Link from "next/link";
import type { SessionArea } from "@/features/session/domain/session";
import { UserBar } from "@/features/session/components/UserBar";
import { dark } from "./dark-theme";

// #165: top bar of the account screens (Mis instituciones), like the Panel's: the light NEXUS logo (to the home page)
// and the user menu.
export function AppBar({ area }: { area: SessionArea }) {
  return <header className={`border-b ${dark.bar} text-[#E6EDF3]`}>
    <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5">
      <Link href="/" className={`rounded ${dark.focus}`}><Image src="/dashboard/logo-claro.webp" alt="NEXUS" width={1200} height={405} loading="eager" className="h-auto w-[112px] md:w-[136px]" /></Link>
      <UserBar area={area} inline />
    </div>
  </header>;
}
