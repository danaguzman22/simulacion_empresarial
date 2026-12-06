"use client";
import { useActionState } from "react";
import { institutionAction } from "../application/institution-actions";
import { dark } from "@/components/shared/dark-theme";
export function InstitutionForm({ institutionId, kind, entityId = "", revision = 0, role, entityName }: { institutionId: string; kind: "request" | "resolve" | "member" | "link"; entityId?: string; revision?: number; role?: string; entityName?: string }) {
  const [state, action, pending] = useActionState(institutionAction, { message: "" });
  // #170: the admin forms live in the institution detail, now in the dark neutral theme too.
  const button = `min-h-11 rounded-xl px-4 text-sm font-bold disabled:opacity-50 ${dark.secondary} ${dark.focus}`;
  const approve = `min-h-11 rounded-xl px-5 text-sm font-black disabled:opacity-50 ${dark.primary} ${dark.focus}`;
  const danger = `min-h-11 rounded-xl border-2 border-rose-400/50 px-4 text-sm font-bold text-[#F4A3A3] hover:bg-rose-500/10 disabled:opacity-50 ${dark.focus}`;
  // #165: asking to join is shown in the participant's "Unirme" (dark neutral theme); the admin forms keep their look.
  const request = kind === "request";
  return <form action={action} className="mt-3 flex flex-wrap gap-3" onSubmit={e => {
    const operation = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    if ((operation === "link" || operation === "revoke" || operation === "teacher") && !window.confirm(operation === "link" ? "La vinculación es permanente: deja de aplicarse el acceso legado. ¿Confirmar?" : "¿Confirmar el cambio de permisos?")) e.preventDefault();
    if (operation === "rejected" && !window.confirm(`¿Rechazar la solicitud${entityName ? ` de ${entityName}` : ""}?`)) e.preventDefault();
  }}>
    <input type="hidden" name="institutionId" value={institutionId} /><input type="hidden" name="revision" value={revision} />
    {request && <><details className="w-full text-sm"><summary className={`w-fit cursor-pointer rounded font-semibold text-[#7DD3FC] hover:underline ${dark.focus}`}>Agregar un mensaje (opcional)</summary><label className="mt-2 block font-semibold text-[#C2CDD8]">Mensaje<textarea name="message" maxLength={1000} rows={2} placeholder="Por ejemplo: tu nombre y la materia o el curso" className="mt-1.5 block w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] px-4 py-3 font-normal text-[#E6EDF3] outline-none placeholder:text-[#5B6B7D] focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25" /></label></details><button className={`min-h-11 rounded-xl px-5 text-sm font-black disabled:opacity-50 ${dark.primary} ${dark.focus}`} disabled={pending} name="operation" value="request">{pending ? "Enviando…" : "Solicitar acceso"}</button></>}
    {kind === "resolve" && <><input type="hidden" name="requestId" value={entityId} /><button className={approve} disabled={pending} name="operation" value="approved">Aprobar como miembro</button><button className={danger} disabled={pending} name="operation" value="rejected">Rechazar</button></>}
    {kind === "member" && <><input type="hidden" name="memberId" value={entityId} /><button className={button} disabled={pending} name="operation" value={role === "teacher" ? "member" : "teacher"}>{role === "teacher" ? "Quitar habilitación para crear empresas" : "Habilitar creación de empresas"}</button><button className={danger} disabled={pending} name="operation" value="revoke">Revocar membresía</button></>}
    {kind === "link" && <><input type="hidden" name="companyId" value={entityId} /><button className={button} disabled={pending} name="operation" value="link">Vincular a esta institución</button></>}
    <p role="status" className="w-full text-sm text-[#C2CDD8] empty:hidden">{state.message}</p>
  </form>;
}
