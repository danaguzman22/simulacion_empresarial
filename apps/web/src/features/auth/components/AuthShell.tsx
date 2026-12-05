import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { dark } from "@/components/shared/dark-theme";
import styles from "./auth.module.css";

// #141: the frame shared by the login screens: night-office background, round "←" button back to the home page (like
// the Master's screens), the NEXUS logotype and the content centered below it.
export function AuthShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <main className={`relative flex min-h-svh flex-col overflow-hidden font-sans ${dark.page}`}>
    <div className={styles.image} aria-hidden>
      <Image src="/portada/oficina-noche.webp" alt="" fill sizes="100vw" loading="eager" fetchPriority="low" />
      <div className={styles.shade} />
    </div>
    <div className={`relative mx-auto flex w-full flex-1 flex-col px-4 pb-10 pt-5 ${wide ? "max-w-4xl" : "max-w-md"}`}>
      <Link href="/" className={`group flex w-fit items-center gap-3 rounded-full text-sm ${dark.focus}`}>
        <span aria-hidden className="grid h-10 w-10 place-items-center rounded-full border border-[#2F3D4C] bg-[#121A24]/60 text-[#C2CDD8] transition group-hover:bg-[#263344] group-hover:text-[#E6EDF3]"><ArrowLeft className="h-4 w-4" /></span>
        <span className="font-semibold text-[#9FB0C2] group-hover:text-[#7DD3FC]">Volver a la portada</span>
      </Link>
      <div className="flex flex-1 flex-col justify-center">
        <Image src="/portada/nexus-logotipo-claro.webp" alt="NEXUS" width={1036} height={278} preload fetchPriority="high" className="mx-auto mt-8 h-auto w-[min(260px,70%)]" />
        {children}
      </div>
    </div>
  </main>;
}
