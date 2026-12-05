import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { dark } from "@/components/shared/dark-theme";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { doors } from "@/features/home/domain/home";
import { getSession } from "@/features/session/application/get-session";

export const dynamic = "force-dynamic";

// #141: "¿Cómo querés entrar?", the two doors (D-31) on their own screen, in the same family as the logins.
// With a session there is nothing to choose: the home page shows "Ya ingresaste" (D-40).
export default async function ChooseDoor() {
  if (await getSession()) redirect("/");
  return <AuthShell wide>
    <div className="mt-8 text-center">
      <h1 className="text-[clamp(1.75rem,4vw,2.25rem)] font-extrabold leading-tight">¿Cómo querés entrar?</h1>
      <p className={`mx-auto mt-3 max-w-xl text-base leading-7 ${dark.soft}`}>Elegí tu tipo de acceso. Si no sabés cuál es el tuyo, preguntale a quien organiza la simulación.</p>
    </div>
    <ul className="mt-8 grid gap-5 md:grid-cols-2">
      {doors.map(door => <li key={door.key} className={`${dark.card} flex flex-col overflow-hidden shadow-2xl shadow-black/40`}>
        <div className="relative aspect-[5/2] border-b border-[#2F3D4C]" aria-hidden>
          <Image src={door.image} alt="" fill sizes="(max-width: 767px) 100vw, 430px" className="object-cover" />
        </div>
        <div className="flex flex-1 flex-col p-6">
          <h2 className="text-xl font-extrabold">{door.title}</h2>
          <p className={`mt-2 flex-1 text-sm leading-6 ${dark.muted}`}>{door.description}</p>
          <Link href={door.href} className={`mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl text-base font-black ${door.primary ? dark.primary : dark.secondary} ${dark.focus}`}>
            {door.action} <ArrowRight aria-hidden className="h-5 w-5" />
          </Link>
        </div>
      </li>)}
    </ul>
    <p className={`mt-8 text-center text-sm ${dark.muted}`}>NEXUS funciona por invitación: tu usuario te lo da quien organiza la simulación.</p>
  </AuthShell>;
}
