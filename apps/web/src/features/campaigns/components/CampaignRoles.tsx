import { getAuthenticatedUserId } from "@/features/auth/application/get-authenticated-user-id";
import { PreparationError } from "@/features/preparation/domain/preparation";
import { campaignRoleLabels } from "../domain/campaign-roles";
import { readCampaignRoles } from "../repositories/campaign-roles.repository";
import { AddCampaignRoleForm, RemoveCampaignRoleForm } from "./CampaignRoleForms";

const when = (date: Date) => date.toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Argentina/Buenos_Aires" });

// #9 (D-52): Miembros of the campaign. Master and Co-Master see who has a role and the history; only the Master adds
// or removes Co-Masters and Observers. The Master is never removed.
export async function CampaignRoles({ campaignId }: { campaignId: string }) {
  const actorId = await getAuthenticatedUserId();
  if (!actorId) return null;
  let data;
  try { data = await readCampaignRoles(campaignId, actorId); }
  catch (error) { if (error instanceof PreparationError) return <p className="text-[#C2CDD8]">{error.message}</p>; throw error; }
  return <section aria-label="Miembros de la campaña" className="space-y-8">
    <div>
      <h2 className="text-xl font-black">Master, Co-Masters y Observadores</h2>
      <p className="mt-1 text-sm text-[#9FB0C2]">El Co-Master hace todo lo del Master, menos dar permisos y la zona de peligro. El Observador ve solo el Dashboard y los Registros de las partidas.</p>
      <ul className="mt-4 divide-y divide-[#2F3D4C] rounded-2xl border border-[#2F3D4C]">
        {data.people.map(person => <li key={person.profileId} className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div><p className="font-semibold">{person.name}</p><p className="text-sm text-[#9FB0C2]">{campaignRoleLabels[person.role]}</p></div>
          {data.canManage && person.role !== "master" && <RemoveCampaignRoleForm campaignId={campaignId} profileId={person.profileId} name={person.name} roleLabel={campaignRoleLabels[person.role]} />}
        </li>)}
      </ul>
      {data.canManage && <AddCampaignRoleForm campaignId={campaignId} />}
      {data.canManage && <p className="mt-2 text-xs text-[#9FB0C2]">Tiene que ser miembro aprobado de la institución y no estar en los equipos de las partidas de esta campaña.</p>}
      {data.legacy && <p className="mt-4 text-sm text-amber-300">La empresa está pendiente de vinculación institucional: no se pueden sumar roles.</p>}
    </div>
    <div>
      <h2 className="text-xl font-black">Historial</h2>
      {data.history.length ? <ul className="mt-3 space-y-2 text-sm">
        {data.history.map(change => <li key={change.id} className="text-[#C2CDD8]"><span className="text-[#9FB0C2]">{when(change.createdAt)}</span> · {change.actorName} {change.operation === "add" ? "sumó a" : "quitó a"} {change.personName} como {campaignRoleLabels[change.role]}</li>)}
      </ul> : <p className="mt-2 text-sm text-[#9FB0C2]">Todavía no hubo cambios.</p>}
    </div>
  </section>;
}
