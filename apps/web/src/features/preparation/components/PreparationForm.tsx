"use client";

import { useActionState, useId, useRef, useState } from "react";
import { Check } from "lucide-react";
import { savePreparationAction, type PreparationActionState } from "../application/preparation-actions";
import type { readPreparation } from "../repositories/preparation.repository";
import { gameNumber } from "@/features/games/domain/game";
import { dark } from "@/components/shared/dark-theme";
import { RowMenu } from "@/components/shared/RowMenu";
import { Editor, KpiRequiredSwitch, Operation } from "./KpiManagement";

export type PreparationData = Awaited<ReturnType<typeof readPreparation>>;

const initial: PreparationActionState = {};
const inputClass = "w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] px-3 py-2 text-[#E6EDF3] focus:outline-2 focus:outline-[#7DD3FC]";

// #174: the KPIs of the game in ONE list: per row the name (with its unit and a small "Nuevo" tag), the initial value,
// the "Obligatorio" switch and "⋯" (Editar definición, Quitar de esta partida). PC: one line per KPI; phone: the name
// with the switch and "⋯" on top and the value across the width below. The values are still saved together with
// "Guardar preparación": each field belongs to the same form through the HTML "form" attribute, so the row forms
// (edit, remove) are never nested inside it. The inherited KPIs are configured above (SourceKpiConfiguration).
export function PreparationForm({ gameId, data }: { gameId: string; data: PreparationData }) {
  const [state, action, pending] = useActionState(savePreparationAction, initial);
  const operationId = useRef<string | null>(null);
  const formId = useId();
  const [copy, setCopy] = useState(false);
  const [open, setOpen] = useState<{ id: string; panel: "edit" | "remove" } | null>(null);
  const [values, setValues] = useState<Record<string, string>>(Object.fromEntries(data.definitions.map(definition => [definition.id, data.values.find(value => value.kpiId === definition.id)?.value ?? ""])));
  const missing = data.definitions.filter(definition => definition.required && !values[definition.id]?.trim());
  const own = data.definitions.filter(definition => !data.predecessor?.some(k => k.id === definition.id));
  const inherited = data.definitions.filter(definition => data.predecessor?.some(k => k.id === definition.id));
  const update = (id: string, value: string) => { operationId.current = null; setValues(current => ({ ...current, [id]: value })); };

  if (data.predecessor?.length && !data.definitions.some(d => d.origin === "new")) return null;

  return <div className="mt-4">
    <ul className="space-y-2" aria-label="KPIs de esta partida">{own.map(definition => {
      const kpi = data.catalog.find(candidate => candidate.id === definition.id);
      const value = values[definition.id] ?? "", negative = definition.valueType === "numeric" && !definition.allowsNegative && value.trim().startsWith("-");
      const unit = definition.valueType === "ordinal" ? "por niveles" : definition.unit;
      const current = open?.id === definition.id ? open.panel : null;
      return <li key={definition.id} className="rounded-2xl border border-[#2F3D4C] bg-[#202B38]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3 sm:flex-nowrap sm:pl-4">
          <div className="min-w-0 flex-1">
            <p className="font-bold [overflow-wrap:anywhere]">{definition.name}
              {definition.inherited ? <span className="ml-2 rounded-full bg-[#2A3441] px-2 py-0.5 align-middle text-[11px] font-bold text-[#C2CDD8]">Heredado</span>
                : definition.origin === "new" && <span className="ml-2 rounded-full bg-[#38BDF8]/10 px-2 py-0.5 align-middle text-[11px] font-bold text-[#7DD3FC]">Nuevo</span>}</p>
            <p className={`text-xs ${dark.muted}`}>{unit}{definition.valueType === "numeric" ? ` · ${definition.precision} decimales` : ""}</p>
          </div>
          {!copy && <div className="order-last w-full sm:order-none sm:w-48">
            <label className="sr-only" htmlFor={`${formId}-${definition.id}`}>Valor inicial de {definition.name}</label>
            {definition.valueType === "ordinal"
              ? <select id={`${formId}-${definition.id}`} form={formId} disabled={pending || definition.inherited} name={`value:${definition.id}`} value={value} onChange={e => update(definition.id, e.target.value)} className={inputClass}>
                  <option value="">Valor inicial…</option>
                  {definition.ordinalOptions.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
                </select>
              : <input id={`${formId}-${definition.id}`} form={formId} disabled={pending || definition.inherited} name={`value:${definition.id}`} inputMode="decimal" maxLength={64} value={value} onChange={e => update(definition.id, e.target.value)}
                  placeholder="Valor inicial" aria-invalid={negative || undefined} className={`${inputClass} ${negative ? "border-rose-400/70" : ""}`} />}
            {definition.inherited && <><input type="hidden" form={formId} name={`value:${definition.id}`} value={value} /><p className={`mt-1 text-xs ${dark.muted}`}>Heredado de {data.source?.name ?? "la partida anterior"}: valor protegido.</p></>}
            {negative && <p role="alert" className="mt-1 text-xs text-[#F4A3A3]">No admite valores negativos.</p>}
          </div>}
          <KpiRequiredSwitch gameId={gameId} data={data} kpiId={definition.id} required={definition.required} />
          <RowMenu label={`Acciones de ${definition.name}`} items={[
            { label: kpi?.canManage ? "Editar definición" : "Ver definición", onSelect: () => setOpen({ id: definition.id, panel: "edit" }) },
            { label: "Quitar de esta partida", danger: true, onSelect: () => setOpen({ id: definition.id, panel: "remove" }) },
          ]} />
        </div>
        {current && <div className="border-t border-[#2F3D4C] px-4 pb-4 pt-3">
          <div className="flex items-center justify-between gap-3">
            <p className={`text-xs font-bold uppercase tracking-wider ${current === "remove" ? "text-[#F4A3A3]" : dark.muted}`}>{current === "remove" ? "Quitar de esta partida" : "Editar definición"}</p>
            <button type="button" onClick={() => setOpen(null)} className={`rounded text-sm font-semibold text-[#7DD3FC] hover:underline ${dark.focus}`}>Contraer</button>
          </div>
          {current === "edit" && (kpi?.canManage ? <Editor kpi={kpi} gameId={gameId} data={data} bare /> : <p className={`mt-2 text-sm ${dark.muted}`}>Definición protegida por uso histórico o por una partida no editable.</p>)}
          {current === "remove" && <Operation gameId={gameId} data={data} kpiId={definition.id} operation="remove_kpi" label="Confirmar: quitar de esta partida">
            <p className="text-sm text-[#C2CDD8]">Se quitarán la asociación y su valor de preparación, si existe. El catálogo y las otras partidas se conservan.</p>
            <label className="flex gap-2 text-sm"><input type="checkbox" name="confirmed" required /> Confirmo quitar este KPI y su valor de esta partida.</label>
          </Operation>}
        </div>}
      </li>;
    })}</ul>

    <form id={formId} action={action} className="mt-5 space-y-4" onChange={() => { operationId.current = null; }} onSubmit={event => {
      // Same ID if the browser retries exactly the same operation.
      operationId.current ??= crypto.randomUUID();
      (event.currentTarget.elements.namedItem("operationId") as HTMLInputElement).value = operationId.current;
    }}>
      <input type="hidden" name="gameId" value={gameId} />
      <input type="hidden" name="operationId" defaultValue="" />
      <input type="hidden" name="revision" value={data.revision} />
      <input type="hidden" name="catalogToken" value={data.catalogToken} />
      <input type="hidden" name="operation" value={copy ? "copy_snapshot" : "save_values"} />
      {!copy && inherited.map(definition => <input key={definition.id} type="hidden" name={`value:${definition.id}`} value={values[definition.id] ?? ""} />)}
      <fieldset disabled={pending} className="space-y-4">
        {data.sources.length > 0 && <div className="space-y-3 rounded-xl border border-[#2F3D4C] p-4">
          <label className="flex gap-2 text-sm"><input type="checkbox" checked={copy} onChange={event => setCopy(event.target.checked)} /> Copiar los valores de un cierre anterior</label>
          {copy && <>
            <select name="sourceId" required className={inputClass} defaultValue="">
              <option value="" disabled>Seleccioná un estado final</option>
              {data.sources.map(source => <option key={source.id} value={source.id}>Partida {gameNumber(source.sequence)}: {source.name}</option>)}
            </select>
            <label className="flex gap-2 text-sm"><input type="checkbox" name="confirmCopy" required /> Confirmo reemplazar los valores preparados por una copia del cierre seleccionado.</label>
          </>}
        </div>}
        {!copy && <p className={`text-xs ${dark.muted}`}>Un campo vacío no es cero. Usá coma o punto para decimales.</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button className={`min-h-11 rounded-xl px-5 font-bold disabled:opacity-50 ${dark.primary} ${dark.focus}`} disabled={pending}>
            {pending ? "Guardando..." : copy ? "Copiar valores" : "Guardar preparación"}</button>
          {!copy && (missing.length
            ? <span className="rounded-full bg-[#3A2A17] px-3 py-1 text-xs font-bold text-[#FDBA74]">{missing.length === 1 ? "Falta 1 KPI obligatorio" : `Faltan ${missing.length} KPIs obligatorios`}</span>
            : <span className="inline-flex items-center gap-1 rounded-full bg-[#153328] px-3 py-1 text-xs font-bold text-[#6EE7A8]"><Check aria-hidden className="h-3.5 w-3.5" />Sin KPIs obligatorios pendientes</span>)}
        </div>
      </fieldset>
      {state.error && <div role="alert" className="space-y-2 text-sm text-red-300">
        <p>{state.error}</p>
        <button type="button" onClick={() => window.location.reload()} className="underline">Recargar datos (descarta cambios sin guardar)</button>
      </div>}
      {state.success && <p role="status" className="text-sm text-emerald-300">{state.success}</p>}
    </form>
  </div>;
}
