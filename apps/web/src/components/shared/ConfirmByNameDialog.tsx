"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { confirmNameMatches } from "./confirm-name";

type Props = {
  // What the button outside says, and the dialog's title ("Eliminar partida").
  label: string;
  // The name to type; also shown so the person knows what to write.
  expectedName: string;
  // What is lost, in short lines.
  consequences: ReactNode;
  // The server action of the form; the typed name travels as "confirmName" and the server checks it again.
  action: (form: FormData) => void;
  pending: boolean;
  pendingLabel: string;
  error?: string;
  success?: ReactNode;
  // Hidden inputs of the form (ids, operation id).
  children?: ReactNode;
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
};

// #107: the shared confirmation for irreversible actions (delete or reset a game; later, delete a campaign, a
// company or a card): an app dialog, never window.confirm. The confirm button stays disabled until the name
// matches. The server checks the same name again, so this dialog is a help, not the protection.
export function ConfirmByNameDialog({ label, expectedName, consequences, action, pending, pendingLabel, error, success, children, onSubmit }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");
  const titleId = useId(), inputId = useId();
  const matches = confirmNameMatches(typed, expectedName);
  // When the server answers (an error, or a success that stays on this screen), close the dialog so the message shows.
  const wasPending = useRef(false);
  useEffect(() => { if (wasPending.current && !pending) dialog.current?.close(); wasPending.current = pending; }, [pending]);
  return <>
    <button type="button" onClick={() => { setTyped(""); dialog.current?.showModal(); }} className="rounded-xl border border-red-300/60 px-4 py-2 text-sm font-bold text-red-200 hover:bg-red-500/10">{label}</button>
    {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
    {success && <p role="status" className="mt-3 text-sm text-emerald-300">{success}</p>}
    <dialog ref={dialog} aria-labelledby={titleId} className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-3xl border border-red-300/30 bg-[#1A2430] p-6 text-[#E6EDF3] backdrop:bg-[#121A24]/70">
      <h2 id={titleId} className="text-xl font-black text-red-200">{label}</h2>
      <div className="mt-4 space-y-2 text-sm text-[#C2CDD8]">{consequences}</div>
      <p className="mt-4 text-sm font-bold text-red-200">Esta acción no se puede deshacer.</p>
      <form action={action} onSubmit={onSubmit} className="mt-5 space-y-3">
        {children}
        <label htmlFor={inputId} className="block text-sm text-[#C2CDD8]">Para confirmar, escribí el nombre: <strong className="text-[#E6EDF3]">{expectedName}</strong></label>
        <input id={inputId} name="confirmName" value={typed} onChange={event => setTyped(event.target.value)} autoComplete="off" spellCheck={false}
          className="w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] px-3 py-2 text-[#E6EDF3] focus-visible:outline-2 focus-visible:outline-red-300" />
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <button type="button" onClick={() => dialog.current?.close()} className="rounded-xl px-4 py-2 text-sm font-bold text-[#C2CDD8] hover:bg-[#263344]">Cancelar</button>
          <button type="submit" disabled={!matches || pending} className="rounded-xl bg-red-500 px-4 py-2 text-sm font-bold text-[#E6EDF3] disabled:cursor-not-allowed disabled:bg-[#2A3441] disabled:text-[#9FB0C2]">{pending ? pendingLabel : label}</button>
        </div>
      </form>
    </dialog>
  </>;
}
