"use client";

import { useActionState, useRef, useState } from "react";
import { updateGameKpiAction, type GameKpiActionState } from "../application/game-kpi-actions";
import type { GameKpiControl, GameKpiControls } from "../repositories/game-kpi.repository";
import { adjustModeLabels, adjustNumeric, REASON_MAX, type AdjustMode } from "../domain/adjustment";

type Data = NonNullable<GameKpiControls>;
const initialState: GameKpiActionState = {};
const inputClass = "w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] px-3 py-2 text-[#E6EDF3]";

function normalizedIdentity(kpi: GameKpiControl) {
  return `${kpi.key} ${kpi.name}`.toLocaleLowerCase("es").replace(/[áéíóú]/g, (letter) => ({ á: "a", é: "e", í: "i", ó: "o", ú: "u" })[letter] ?? letter);
}

function isLeadTime(kpi: GameKpiControl) {
  return /(^|\s|_)(lead[_ -]?time)(\s|_|$)/.test(normalizedIdentity(kpi));
}

function isFunds(kpi: GameKpiControl) {
  return /(^|\s|_)(budget|presupuesto|fondos|funds|cash)(\s|_|$)/.test(normalizedIdentity(kpi));
}

// #95 (D-54): three ways to adjust a numeric KPI (new value, amount, percent), with the resulting value shown before
// confirming and an optional public reason for the wall. Level KPIs only take a new value. The server recalculates
// everything; the preview uses the same exact arithmetic.
function KpiControl({ gameId, data, kpi }: { gameId: string; data: Data; kpi: GameKpiControl }) {
  const [currentValue, setCurrentValue] = useState(kpi.value ?? "");
  const [currentRevision, setCurrentRevision] = useState(data.revision);
  const numeric = kpi.valueType === "numeric";
  const [mode, setMode] = useState<AdjustMode>(numeric && isFunds(kpi) ? "amount" : numeric && isLeadTime(kpi) ? "percent" : "value");
  const [newValue, setNewValue] = useState(kpi.value ?? "");
  const [quantity, setQuantity] = useState(mode === "percent" ? "10" : "");
  const [reason, setReason] = useState("");
  const [state, action, pending] = useActionState(async (previous: GameKpiActionState, form: FormData) => {
    const result = await updateGameKpiAction(previous, form);
    if (result.success && result.revision !== undefined && result.value !== undefined) {
      setCurrentRevision(result.revision); setCurrentValue(result.value); setNewValue(result.value); setReason("");
    }
    return result;
  }, initialState);
  const operationId = useRef<string | null>(null);
  const signed = useRef<HTMLInputElement>(null);
  const ordinalLabel = kpi.ordinalOptions.find((option) => option.key === currentValue)?.label;
  const currentDisplay = kpi.valueType === "ordinal" ? (ordinalLabel ?? (currentValue || "Sin configurar")) : (currentValue || "Sin configurar");
  const unit = kpi.unit ? ` ${kpi.unit}` : "";
  const preview = (sign: "-" | "") => mode !== "value" && currentValue && quantity.trim() ? adjustNumeric(currentValue, mode, `${sign}${quantity.trim().replace(/^[-+]/, "")}`, kpi.precision) : null;
  const down = preview("-"), up = preview("");
  const zeroPercent = mode === "percent" && currentValue !== "" && Number(currentValue) === 0;
  const button = "min-h-11 rounded-xl px-3 font-bold disabled:opacity-50";
  return <form action={action} className="rounded-2xl border border-[#2F3D4C] p-5" onChange={() => { operationId.current = null; }} onSubmit={(event) => {
    operationId.current ??= crypto.randomUUID();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (signed.current) signed.current.value = mode === "value" ? "" : `${submitter?.dataset.sign ?? ""}${quantity.trim().replace(/^[-+]/, "")}`;
    (event.currentTarget.elements.namedItem("operationId") as HTMLInputElement).value = operationId.current;
  }}>
    <input type="hidden" name="gameId" value={gameId} />
    <input type="hidden" name="kpiDefinitionId" value={kpi.id} />
    <input type="hidden" name="roundId" value={data.activeRoundId ?? ""} />
    <input type="hidden" name="revision" value={currentRevision} readOnly />
    <input type="hidden" name="roundRevision" value={data.activeRoundRevision ?? ""} />
    <input type="hidden" name="operationId" defaultValue="" />
    <input type="hidden" name="mode" value={mode} readOnly />
    <input ref={signed} type="hidden" name="quantity" defaultValue="" />
    <h3 className="font-bold">{kpi.name}</h3>
    <p className="mt-2 text-sm text-[#9FB0C2]">Actual: <span className="font-semibold text-[#E6EDF3]">{currentDisplay}{unit}</span></p>
    {data.canEdit ? <>
      {numeric && <div role="radiogroup" aria-label={`Cómo ajustar ${kpi.name}`} className="mt-4 grid grid-cols-3 gap-1 rounded-xl border border-[#2F3D4C] p-1 text-xs font-bold">
        {(["value", "amount", "percent"] as const).map(m => <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => { setMode(m); setQuantity(m === "percent" ? "10" : ""); operationId.current = null; }}
          className={`min-h-10 rounded-lg ${mode === m ? "bg-[#38BDF8] text-[#0B1620]" : "text-[#C2CDD8] hover:bg-[#263344]"}`}>{adjustModeLabels[m]}</button>)}
      </div>}
      {mode === "value" ? (kpi.valueType === "ordinal"
        ? <select name="value" value={newValue} onChange={(event) => setNewValue(event.target.value)} className={`${inputClass} mt-4`} aria-label={`Nuevo valor de ${kpi.name}`}>
            {kpi.ordinalOptions.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
          </select>
        : <input name="value" value={newValue} onChange={(event) => setNewValue(event.target.value)} inputMode="decimal" className={`${inputClass} mt-4`} aria-label={`Nuevo valor de ${kpi.name}`} />)
        : <>
          <label className="mt-4 block text-sm font-semibold text-[#E6EDF3]" htmlFor={`quantity-${kpi.id}`}>{mode === "amount" ? `Monto${unit}` : "Porcentaje"}</label>
          <div className="mt-2 flex items-center gap-2"><input id={`quantity-${kpi.id}`} inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} className={inputClass} />{mode === "percent" && <span className="font-bold">%</span>}</div>
          {zeroPercent && <p className="mt-2 text-sm text-amber-300">El valor actual es 0: un porcentaje no lo cambia. Podés guardarlo igual.</p>}
          {(down || up) && <div className="mt-3 rounded-xl border border-[#38BDF8]/15 bg-[#202B38] p-3 text-sm text-[#C2CDD8]">
            <p>{mode === "amount" ? "Si restás" : "Si baja"}: <strong className="text-[#E6EDF3]">{down?.ok ? `${currentValue} → ${down.value}${unit}` : down?.message}</strong></p>
            <p>{mode === "amount" ? "Si sumás" : "Si sube"}: <strong className="text-[#E6EDF3]">{up?.ok ? `${currentValue} → ${up.value}${unit}` : up?.message}</strong></p>
          </div>}
        </>}
      {mode === "value" && newValue !== currentValue && newValue.trim() && <p className="mt-2 text-sm text-[#C2CDD8]">Resultado: <strong className="text-[#E6EDF3]">{kpi.valueType === "ordinal" ? kpi.ordinalOptions.find(o => o.key === newValue)?.label : newValue}{unit}</strong></p>}
      <label className="mt-4 block text-sm font-semibold text-[#E6EDF3]" htmlFor={`reason-${kpi.id}`}>Motivo (se ve en el muro) <span className="font-normal text-[#9FB0C2]">· opcional</span></label>
      <input id={`reason-${kpi.id}`} name="reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={REASON_MAX} className={`${inputClass} mt-2`} placeholder="Ej.: Huelga de transporte" />
      {mode === "value"
        ? <button type="submit" disabled={pending} className={`${button} mt-3 bg-[#38BDF8] px-4 text-[#0B1620]`}>{pending ? "Guardando…" : "Guardar cambio"}</button>
        : <div className="mt-3 grid grid-cols-2 gap-3">
            <button type="submit" data-sign="-" disabled={pending} className={`${button} border border-red-400/70 bg-red-600/20 text-red-200`}>{mode === "amount" ? "− Restar" : "↓ Bajar"}</button>
            <button type="submit" data-sign="" disabled={pending} className={`${button} border border-emerald-400/70 bg-emerald-600/20 text-emerald-200`}>{mode === "amount" ? "+ Sumar" : "↑ Subir"}</button>
          </div>}
      {state.error && <p role="alert" className="mt-3 text-sm text-red-300">{state.error}</p>}
      {state.success && <p role="status" className="mt-3 text-sm text-emerald-300">{state.success}</p>}
    </> : null}
  </form>;
}

export function GameKpiControlsPanel({ gameId, data }: { gameId: string; data: Data }) {
  return <section className="mt-8 rounded-3xl border border-[#2F3D4C] bg-[#202B38] p-6 md:p-8" aria-labelledby="game-kpi-controls-title">
    <h2 id="game-kpi-controls-title" className="text-2xl font-black">Controles de la partida</h2>
    {data.kpis.length === 0 ? <p className="mt-4 text-sm text-[#9FB0C2]">No hay KPIs seleccionados para esta partida. Se eligen en la pestaña KPIs mientras la partida está en preparación.</p> : <>
      <p className="mt-2 text-sm text-[#9FB0C2]">Estado actual de los indicadores seleccionados.</p>
      <div className="mt-5 grid gap-4 md:grid-cols-2">{data.kpis.map((kpi) => <KpiControl key={kpi.id} gameId={gameId} data={data} kpi={kpi} />)}</div>
    </>}
    {!data.canEdit && data.allCompleted && <p className="mt-5 text-sm text-[#9FB0C2]">Todos los períodos finalizaron. Los controles quedan en solo lectura durante la evaluación final.</p>}
    {!data.canEdit && !data.allCompleted && !data.hasActiveRound && <p className="mt-5 text-sm text-[#9FB0C2]">Iniciá un período para registrar cambios operativos.</p>}
    {!data.canEdit && !data.allCompleted && data.hasActiveRound && <p className="mt-5 text-sm text-[#9FB0C2]">Solo lectura.</p>}
  </section>;
}
