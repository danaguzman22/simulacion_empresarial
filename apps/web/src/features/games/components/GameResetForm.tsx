"use client";

import { useActionState, useRef } from "react";
import { ConfirmByNameDialog } from "@/components/shared/ConfirmByNameDialog";
import { resetGameAction } from "../application/game-lifecycle-actions";

// #107: resetting a game in progress discards its whole execution, so it lives in the danger zone and is
// confirmed by typing the game's name (checked again by the server).
export function GameResetForm({ gameId, gameName }: { gameId: string; gameName: string }) {
  const [state, action, pending] = useActionState(resetGameAction, {});
  const operationId = useRef<string | null>(null);
  return <div>
    <p className="mb-3 text-sm text-[#C2CDD8]">Descarta lo jugado y vuelve a la preparación previa al inicio.</p>
    <ConfirmByNameDialog label="Reiniciar partida" expectedName={gameName} action={action} pending={pending} pendingLabel="Reiniciando…" error={state.error} success={state.success}
      consequences={<><p>Se descarta esta ejecución: períodos jugados, registros, situaciones y avisos.</p><p>La partida vuelve a su preparación. Se conservan los KPIs incluidos o excluidos, sus modos y valores iniciales, y vas a poder configurarla de nuevo.</p></>}
      onSubmit={event => {
        operationId.current ??= crypto.randomUUID();
        (event.currentTarget.elements.namedItem("operationId") as HTMLInputElement).value = operationId.current;
      }}>
      <input type="hidden" name="gameId" value={gameId} />
      <input type="hidden" name="operationId" defaultValue="" />
    </ConfirmByNameDialog>
  </div>;
}
