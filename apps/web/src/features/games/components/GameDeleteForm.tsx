"use client";

import { useActionState, useRef } from "react";
import { ConfirmByNameDialog } from "@/components/shared/ConfirmByNameDialog";
import { deleteGameAction } from "../application/game-lifecycle-actions";

// #107: in the danger zone, confirmed by typing the game's name (checked again by the server).
export function GameDeleteForm({ gameId, gameName }: { gameId: string; gameName: string }) {
  const [state, action, pending] = useActionState(deleteGameAction, {});
  const operationId = useRef<string | null>(null);
  return <div>
    <p className="mb-3 text-sm text-slate-300">Borra la partida y todo lo que tiene. Después vas a la campaña.</p>
    <ConfirmByNameDialog label="Eliminar partida" expectedName={gameName} action={action} pending={pending} pendingLabel="Eliminando…" error={state.error}
      consequences={<><p>Se eliminan permanentemente los datos de esta partida:</p><ul className="list-inside list-disc"><li>su preparación (KPIs, tiempos, metas, reglas);</li><li>sus fichas y sus equipos;</li><li>sus períodos, registros, situaciones y avisos.</li></ul><p>Las fichas base de la campaña no se tocan.</p></>}
      onSubmit={event => {
        operationId.current ??= crypto.randomUUID();
        (event.currentTarget.elements.namedItem("operationId") as HTMLInputElement).value = operationId.current;
      }}>
      <input type="hidden" name="gameId" value={gameId} />
      <input type="hidden" name="operationId" defaultValue="" />
    </ConfirmByNameDialog>
  </div>;
}
