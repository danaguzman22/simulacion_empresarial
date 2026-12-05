import type { ReactNode } from "react";
import { dark } from "@/components/shared/dark-theme";

// #141: the card of both logins (participant and administration), so they stay the same: a small label with the
// door, "Ingresar a NEXUS", one line about who it is for, the form, and the note about accounts at the bottom.
export const authLabel = "block text-sm font-semibold text-[#C2CDD8]";
export const authField = "mt-1.5 block min-h-12 w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] px-4 text-[#E6EDF3] outline-none transition placeholder:text-[#5B6B7D] focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25";
export const authButton = `min-h-12 w-full rounded-xl text-base font-black disabled:cursor-wait disabled:opacity-60 ${dark.primary} ${dark.focus}`;
export const authError = "rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200";
export const authNotice = "rounded-xl border border-[#2F3D4C] bg-[#121A24] px-4 py-3 text-sm text-[#C2CDD8]";
export const authLink = "font-bold text-[#7DD3FC] hover:underline disabled:opacity-50";
export const noAccountNote = "¿No tenés cuenta? Pedísela a quien organiza la simulación.";

export function AuthCard({ kicker, title, intro, children, footer }: { kicker: string; title: string; intro?: string; children: ReactNode; footer?: ReactNode }) {
  return <section className={`${dark.card} mt-8 p-6 shadow-2xl shadow-black/40`}>
    <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#7DD3FC]">{kicker}</p>
    <h1 className="mt-2 text-2xl font-extrabold">{title}</h1>
    {intro && <p className={`mt-2 text-sm leading-6 ${dark.muted}`}>{intro}</p>}
    <div className="mt-6">{children}</div>
    {footer && <div className={`mt-5 text-center text-sm ${dark.muted}`}>{footer}</div>}
  </section>;
}
