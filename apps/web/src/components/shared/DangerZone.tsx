import type { ReactNode } from "react";

// #107: irreversible actions live apart, at the end of the screen, folded ("Zona de peligro ▸", closed by default).
export function DangerZone({ children }: { children: ReactNode }) {
  return <details className="group mt-12 rounded-3xl border border-red-400/30 bg-red-500/[0.04] p-5">
    <summary className="cursor-pointer list-none text-sm font-black uppercase tracking-widest text-red-200 marker:hidden">
      Zona de peligro <span aria-hidden className="inline-block transition group-open:rotate-90">▸</span>
    </summary>
    <div className="mt-5 space-y-6">{children}</div>
  </details>;
}
