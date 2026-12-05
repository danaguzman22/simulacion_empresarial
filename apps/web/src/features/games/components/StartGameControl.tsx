"use client";
import { useRef } from "react";
import { StartGameForm } from "./StartGameForm";

type FormProps = { gameId: string; revision: number; catalogToken: string; periodRevision: number };

// One compact "Iniciar partida" button at the end of the tab bar. It is enabled only when nothing is missing;
// the confirmation, the missing items and the non-blocking warnings open in a dialog.
export function StartGameControl({ form, missing, warnings }: { form: FormProps; missing: string[]; warnings: string[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const ready = missing.length === 0;
  const open = () => dialog.current?.showModal();
  return <div className="flex items-center gap-3 pb-2">
    {warnings.length > 0 && <button type="button" onClick={open} className="text-sm text-amber-200 underline-offset-2 hover:underline">⚠ {warnings.length === 1 ? "1 aviso" : `${warnings.length} avisos`}</button>}
    {!ready && <button type="button" onClick={open} className="text-sm text-[#C2CDD8] underline-offset-2 hover:underline">Falta ({missing.length})</button>}
    <button type="button" onClick={open} disabled={!ready} className="rounded-xl bg-[#38BDF8] px-4 py-2 text-sm font-bold text-[#0B1620] disabled:cursor-not-allowed disabled:bg-[#2A3441] disabled:text-[#9FB0C2]">Iniciar partida</button>
    <dialog ref={dialog} aria-labelledby="start-game-title" className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-3xl border border-[#2F3D4C] bg-[#1A2430] p-6 text-[#E6EDF3] backdrop:bg-[#121A24]/70">
      <h2 id="start-game-title" className="text-xl font-black">Iniciar partida</h2>
      {!ready && <><p className="mt-4 font-bold text-[#E6EDF3]">Falta para iniciar:</p>
        <ul className="mt-1 list-inside list-disc text-sm text-[#C2CDD8]">{missing.map(item => <li key={item}>{item}</li>)}</ul></>}
      {warnings.length > 0 && <ul aria-label="Avisos" className="mt-4 space-y-1 text-sm text-amber-200">{warnings.map(item => <li key={item}>⚠ {item}</li>)}</ul>}
      {ready && <StartGameForm key={`${form.revision}:${form.catalogToken}:${form.periodRevision}`} {...form} />}
      <form method="dialog" className="mt-5 text-right"><button className="rounded-xl px-4 py-2 text-sm font-bold text-[#C2CDD8] hover:bg-[#263344]">Cerrar</button></form>
    </dialog>
  </div>;
}
