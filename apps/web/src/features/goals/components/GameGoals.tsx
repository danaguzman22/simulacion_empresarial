import { CompactRow, type RowPanel } from "@/components/shared/CompactRow";
import { FloatingPanel } from "@/components/shared/FloatingPanel";
import { dark } from "@/components/shared/dark-theme";
import { getGoals } from "../application/goal-actions";
import { goalCondition, resultLabels } from "../domain/goal";
import { GoalForm } from "./GoalForm";

// #174: one compact row per goal (the title and its condition in small print); the actions in "⋯" (Editar, Eliminar);
// tapping the row unfolds the edit form, or the evaluation form while the game is pending evaluation.
export async function GameGoals({gameId}:{gameId:string}) {
  const data = await getGoals(gameId);if(!data) return null;
  const evaluating = data.status === "evaluation" || data.status === "completed";
  const chip = (fulfilled: boolean | null) => fulfilled === null ? <span className="shrink-0 rounded-full bg-[#3A2A17] px-2.5 py-1 text-xs font-bold text-[#FDBA74]">Pendiente</span>
    : fulfilled ? <span className="shrink-0 rounded-full bg-[#153328] px-2.5 py-1 text-xs font-bold text-[#6EE7A8]">Cumplida</span>
    : <span className="shrink-0 rounded-full bg-[#3A1F26] px-2.5 py-1 text-xs font-bold text-[#F4A3A3]">No cumplida</span>;
  return <section className="mt-8 rounded-3xl border border-[#2F3D4C] bg-[#202B38]/40 p-4 sm:p-6 md:p-8" aria-label="Metas de la partida">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-black">{data.status === "evaluation" ? "Evaluación de metas" : "Metas de la partida"}</h2>
      {data.canCreate && <FloatingPanel key={data.goals.length} label={["active","paused"].includes(data.status) ? "Agregar nueva meta" : "Agregar meta"} width="sm:w-[30rem]"><GoalForm data={data} operation="create"/></FloatingPanel>}
    </div>
    {!data.goals.length && <p className={`mt-4 ${dark.muted}`}>Sin metas evaluables. La partida puede finalizar sin resultado.</p>}
    <ul className="mt-4 space-y-2">{data.goals.map(goal => {
      const details = <div className="mt-2 space-y-2 text-sm">
        {goal.description && <p className={`whitespace-pre-wrap ${dark.soft}`}>{goal.description}</p>}
        {goal.createdRoundSequence !== null && <p className={dark.muted}>Agregada durante {goal.createdPeriodLabel} {goal.createdRoundSequence}{!goal.createdDuringRoundId ? " (ejecución reiniciada)" : ""}</p>}
        {evaluating && <>
          {data.status === "evaluation" && goal.goalType === "kpi" && <p>Valor actual: {goal.currentLabel}</p>}
          <p className={dark.soft}>{goal.suggestion === null ? "Evaluación manual · Sin sugerencia" : `Sugerencia del sistema: ${goal.suggestion ? "Cumplida" : "No cumplida"}`}</p>
          {goal.observation && <p className="whitespace-pre-wrap">Observación: {goal.observation}</p>}
        </>}
      </div>;
      const panels: RowPanel[] = [];
      if (data.canEvaluate) panels.push({ key: "evaluate", label: "Evaluar", content: <>{details}<GoalForm data={data} goal={goal} operation="evaluate"/></> });
      if (data.canEdit && goal.createdRoundSequence === null) panels.push(
        { key: "edit", label: "Editar", content: <GoalForm data={data} goal={goal} operation="update"/> },
        { key: "delete", label: "Eliminar", danger: true, content: <GoalForm data={data} goal={goal} operation="delete"/> });
      if (!panels.length || (!data.canEvaluate && evaluating)) panels.unshift({ key: "details", label: "Detalle", menu: false, content: details });
      return <CompactRow key={`${goal.id}:${goal.revision}`} title={goal.title} meta={goalCondition(goal)} menuLabel={`Acciones de ${goal.title}`}
        aside={evaluating ? chip(goal.fulfilled) : undefined} panels={panels} />;
    })}</ul>
    {data.result && <div className="mt-5 rounded-2xl border border-[#2F3D4C] bg-[#202B38] p-4"><h3 className="font-bold">{data.status === "completed" ? "Resultado final" : "Resultado"}</h3>
      {data.result.evaluatedCount === 0 ? <p>Sin metas evaluables</p> : <><p>{data.result.fulfilledCount} de {data.result.evaluatedCount} metas cumplidas · {(100*data.result.fulfilledCount/data.result.evaluatedCount).toFixed(2)} %</p><p className="text-lg font-bold">{resultLabels[data.result.category as keyof typeof resultLabels]}</p></>}
    </div>}
    {data.status === "evaluation" && data.goals.some(g=>g.fulfilled === null) && <p className="mt-4 text-[#FDBA74]">Evaluá todas las metas antes de finalizar la partida.</p>}
  </section>;
}
