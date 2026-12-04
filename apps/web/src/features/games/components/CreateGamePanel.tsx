"use client";
import { useState } from "react";
import { CreateGameForm } from "./CreateGameForm";

// #78: "Crear partida" is a button; the form opens below it and can be closed without creating anything.
export function CreateGamePanel({ campaignId }: { campaignId: string }) {
  const [open, setOpen] = useState(false);
  return <div className="w-full sm:w-auto">
    {!open && <div className="flex justify-end"><button type="button" onClick={() => setOpen(true)} className="rounded-xl bg-[#38BDF8] px-4 py-2 font-bold text-[#0B1620] hover:bg-[#7DD3FC] focus-visible:outline-2 focus-visible:outline-[#7DD3FC]">Crear partida</button></div>}
    {open && <div className="rounded-3xl border border-[#2F3D4C] bg-[#202B38] p-6 sm:w-[380px]">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xl font-black">Crear partida</h3>
        <button type="button" onClick={() => setOpen(false)} className="text-sm text-[#C2CDD8] hover:text-[#E6EDF3]">Cerrar</button>
      </div>
      <div className="mt-6"><CreateGameForm campaignId={campaignId} /></div>
    </div>}
  </div>;
}
