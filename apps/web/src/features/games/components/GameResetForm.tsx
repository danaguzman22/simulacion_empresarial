"use client";

import { useActionState, useRef } from "react";
import { ConfirmByNameDialog } from "@/components/shared/ConfirmByNameDialog";
import { resetGameAction } from "../application/game-lifecycle-actions";

// #107: resetting a game in progress discards its whole execution, so it lives in the danger zone and is
// confirmed by typing the game's name (checked again by the server). D-58: "Reiniciar esta partida", saying what is lost.
export function GameResetForm({ gameId, gameName }: { gameId: string; gameName: string }) {
  const [state, action, pending] = useActionState(resetGameAction, {});
  const operationId = useRef<string | null>(null);
  return <div>
    <p className="mb-3 text-sm text-[#C2CDD8]">Borra lo jugado en esta partida y la vuelve a la preparación previa al inicio.</p>
    <ConfirmByNameDialog label="Reiniciar esta partida" expectedName={gameName} action={action} pending={pending} pendingLabel="Reiniciando…" error={state.error} success={state.success}
      consequences={<><p><b>Se borra lo jugado:</b> el muro, los cambios de KPI, los períodos y las evaluaciones de las metas. Los usos de habilidades y las revelaciones se descartan y cada departamento recupera su cupo.</p><p>La partida vuelve a su preparación: se conservan las fichas, las metas, las reglas, los tiempos, los integrantes y los KPIs con sus valores iniciales.</p></>}
      onSubmit={event => {
        operationId.current ??= crypto.randomUUID();
        (event.currentTarget.elements.namedItem("operationId") as HTMLInputElement).value = operationId.current;
      }}>
      <input type="hidden" name="gameId" value={gameId} />
      <input type="hidden" name="operationId" defaultValue="" />
    </ConfirmByNameDialog>
  </div>;
}
