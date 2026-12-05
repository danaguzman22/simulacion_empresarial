import { getAuthenticatedUserId } from "@/features/auth/application/get-authenticated-user-id";
import { PreparationError } from "@/features/preparation/domain/preparation";
import { readGameAbilityUses } from "../repositories/ability-use.repository";
import { AbilityUndoForm } from "./AbilityUndoForm";

const time = (date: Date) => date.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" });

// #23: Control tab. Every ability use of the game (Master and Co-Master), with "Deshacer" while the game is active or paused.
export async function GameAbilityUses({ gameId }: { gameId: string }) {
  const actorId = await getAuthenticatedUserId();
  if (!actorId) return null;
  let data;
  try { data = await readGameAbilityUses(gameId, actorId); }
  catch (error) { if (error instanceof PreparationError) return null; throw error; }
  return <section aria-label="Habilidades usadas" className="mt-8">
    <h2 className="text-xl font-black">Habilidades usadas</h2>
    {data.uses.length === 0 ? <p className="mt-2 text-sm text-[#9FB0C2]">Todavía nadie usó una habilidad.</p>
      : <ul className="mt-3 divide-y divide-[#2F3D4C] rounded-2xl border border-[#2F3D4C]">
        {data.uses.map(use => <li key={use.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
          <div className={use.undoneAt ? "text-[#9FB0C2] line-through" : ""}>
            <p className="font-semibold">{use.department} · {use.ability}</p>
            <p className="text-sm text-[#9FB0C2]">{use.periodLabel} {use.roundSequence} · {time(use.usedAt)} · {use.actorName}</p>
          </div>
          {use.undoneAt ? <p className="text-sm text-[#9FB0C2]">Deshecho{use.undoneByName ? ` por ${use.undoneByName}` : ""}</p>
            : data.canUndo && <AbilityUndoForm gameId={gameId} useId={use.id} label={use.ability} />}
        </li>)}
      </ul>}
  </section>;
}
