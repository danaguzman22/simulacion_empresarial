import { getGameParticipants } from "../application/get-game-participants";
import { TeamBoard } from "./TeamBoard";

// #174: Equipos as compact department rows with "⋯" menus (TeamBoard); the legacy notice stays.
export async function GameParticipants({ gameId }: { gameId: string }) {
  const data = await getGameParticipants(gameId);
  if (!data) return null;
  return <>
    {data.legacy && <p className="mt-6 rounded-2xl border border-[#7A4A16] bg-[#3A2A17]/50 p-4 text-sm text-[#FDBA74]">Empresa pendiente de vinculación institucional. Se conservan los integrantes actuales; no se permiten nuevas asignaciones ni cambios de departamento.</p>}
    <TeamBoard gameId={gameId} departments={data.departments} members={data.members} candidates={data.candidates} canManage={data.canManage} canAssign={!data.legacy} />
  </>;
}
