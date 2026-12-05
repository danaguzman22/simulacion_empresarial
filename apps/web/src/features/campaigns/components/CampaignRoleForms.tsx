"use client";
import { useActionState } from "react";
import { campaignRoleAction, type CampaignRoleState } from "../application/campaign-role-actions";

const input = "mt-1 block w-full rounded bg-[#1A2430] p-2";
const button = "rounded border border-[#38BDF8] px-3 py-2 text-sm disabled:opacity-50";

// #9: the Master adds a Co-Master or Observer with the e-mail the person uses to enter NEXUS.
export function AddCampaignRoleForm({ campaignId }: { campaignId: string }) {
  const [state, action, pending] = useActionState<CampaignRoleState, FormData>(campaignRoleAction, {});
  return <form action={action} className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
    <input type="hidden" name="operation" value="add" /><input type="hidden" name="campaignId" value={campaignId} />
    <label className="text-sm">Correo de la persona<input name="email" type="email" required maxLength={254} autoComplete="off" className={input} /></label>
    <label className="text-sm">Rol<select name="role" defaultValue="co_master" className={input}><option value="co_master">Co-Master</option><option value="observer">Observador</option></select></label>
    <button className={button} disabled={pending}>{pending ? "Sumando…" : "Sumar"}</button>
    <p role="status" className={`text-sm sm:col-span-3 ${state.error ? "text-rose-300" : "text-emerald-300"}`}>{state.error ?? state.success}</p>
  </form>;
}

export function RemoveCampaignRoleForm({ campaignId, profileId, name, roleLabel }: { campaignId: string; profileId: string; name: string; roleLabel: string }) {
  const [state, action, pending] = useActionState<CampaignRoleState, FormData>(campaignRoleAction, {});
  return <form action={action} onSubmit={e => { if (!window.confirm(`¿Quitar a ${name} como ${roleLabel} de la campaña?`)) e.preventDefault(); }}>
    <input type="hidden" name="operation" value="remove" /><input type="hidden" name="campaignId" value={campaignId} /><input type="hidden" name="profileId" value={profileId} />
    <button className={button} disabled={pending}>{pending ? "Quitando…" : "Quitar"}</button>
    {state.error && <p role="status" className="mt-1 text-sm text-rose-300">{state.error}</p>}
  </form>;
}
