import type { ReactNode } from "react";

// #107: irreversible actions live apart, at the end of the screen, folded ("Zona de peligro ▸", closed by default).
export function DangerZone({ children }: { children: ReactNode }) {
  return <details className="group mt-10 rounded-2xl border border-[#7A2E2E] bg-[#2A1A1F] p-5">
    <summary className="cursor-pointer list-none text-sm font-black uppercase tracking-widest text-[#FCA5A5] marker:hidden">
      Zona de peligro <span aria-hidden className="inline-block transition group-open:rotate-90">▸</span>
    </summary>
    <div className="mt-5 space-y-6">{children}</div>
  </details>;
}
