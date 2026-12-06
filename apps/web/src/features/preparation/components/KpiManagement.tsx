"use client";

import {
  useActionState,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  manageKpiAction,
} from "../application/preparation-actions";

import type {
  PreparationData,
} from "./PreparationForm";
import { CompactRow, type RowPanel } from "@/components/shared/CompactRow";
import { SaveSwitch } from "@/components/shared/SaveSwitch";
import { KpiDefinitionForm } from "./KpiDefinitionForm";

const field =
  "w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] px-3 py-2 text-[#E6EDF3]";

type CatalogKpi =
  PreparationData["catalog"][number];

type ValueType =
  | "numeric"
  | "ordinal";

type OrdinalOption = {
  key: string;
  label: string;
  position: number;
};

function Operation({
  gameId,
  data,
  kpiId,
  operation,
  children,
  label,
}: {
  gameId: string;
  data: PreparationData;
  kpiId: string;
  operation: string;
  children?: ReactNode;
  label: string;
}) {
  const [
    state,
    action,
    pending,
  ] = useActionState(
    manageKpiAction,
    {}
  );

  const id =
    useRef<string | null>(
      null
    );

  return (
    <form
      action={action}
      className="mt-3 space-y-3"
      onChange={() => {
        id.current = null;
      }}
      onSubmit={(
        event
      ) => {
        id.current ??=
          crypto.randomUUID();

        const input =
          event.currentTarget.elements.namedItem(
            "operationId"
          ) as HTMLInputElement;

        input.value =
          id.current;
      }}
    >
      <input
        type="hidden"
        name="gameId"
        value={gameId}
      />

      <input
        type="hidden"
        name="kpiId"
        value={kpiId}
      />

      <input
        type="hidden"
        name="operation"
        value={operation}
      />

      <input
        type="hidden"
        name="operationId"
        defaultValue=""
      />

      <input
        type="hidden"
        name="revision"
        value={data.revision}
      />

      <input
        type="hidden"
        name="catalogToken"
        value={
          data.catalogToken
        }
      />

      <fieldset
        disabled={pending}
        className="space-y-3"
      >
        {children}

        <button
          className="rounded-xl bg-[#38BDF8] px-3 py-2 font-bold text-[#0B1620] disabled:opacity-50"
          disabled={pending}
        >
          {pending
            ? "Guardando…"
            : label}
        </button>
      </fieldset>

      {state.error && (
        <div
          role="alert"
          className="text-sm text-red-300"
        >
          <p>
            {state.error}
          </p>

          <button
            type="button"
            className="underline"
            onClick={() =>
              window.location.reload()
            }
          >
            Recargar datos
            (descarta cambios sin
            guardar)
          </button>
        </div>
      )}

      {state.success && (
        <p
          role="status"
          className="text-sm text-emerald-300"
        >
          {state.success}
        </p>
      )}
    </form>
  );
}

// #174: bare shows only the form (inside a compact row), without its own "Editar definición" fold.
function Editor({
  kpi,
  gameId,
  data,
  bare = false,
}: {
  kpi: CatalogKpi;
  gameId: string;
  data: PreparationData;
  bare?: boolean;
}) {
  const Shell = bare ? "div" : "details";
  const [
    valueType,
    setValueType,
  ] = useState<ValueType>(
    kpi.valueType
  );

  const [
    ordinalOptions,
    setOrdinalOptions,
  ] = useState<
    OrdinalOption[]
  >(
    kpi.ordinalOptions.map(
      (option) => ({
        ...option,
      })
    )
  );

  function changeType(
    nextType: ValueType
  ) {
    setValueType(
      nextType
    );

    if (
      nextType ===
        "ordinal" &&
      ordinalOptions.length ===
        0
    ) {
      setOrdinalOptions([
        {
          key: "low",
          label: "Bajo",
          position: 0,
        },
        {
          key: "high",
          label: "Alto",
          position: 1,
        },
      ]);
    }
  }

  function updateOption(
    index: number,
    property:
      | "key"
      | "label",
    value: string
  ) {
    setOrdinalOptions(
      (current) =>
        current.map(
          (
            option,
            optionIndex
          ) =>
            optionIndex ===
            index
              ? {
                  ...option,
                  [property]:
                    value,
                }
              : option
        )
    );
  }

  function addOption() {
    setOrdinalOptions(
      (current) => [
        ...current,
        {
          key: "",
          label: "",
          position:
            current.length,
        },
      ]
    );
  }

  function removeOption(
    index: number
  ) {
    setOrdinalOptions(
      (current) =>
        current
          .filter(
            (
              _option,
              optionIndex
            ) =>
              optionIndex !==
              index
          )
          .map(
            (
              option,
              position
            ) => ({
              ...option,
              position,
            })
          )
    );
  }

  return (
    <Shell className={bare ? "" : "mt-3"}>
      {!bare && <summary className="cursor-pointer text-[#7DD3FC]">
        Editar definición
      </summary>}

      <Operation
        gameId={gameId}
        data={data}
        kpiId={kpi.id}
        operation="edit_kpi"
        label="Guardar definición"
      >
        <input
          type="hidden"
          name="valueType"
          value={valueType}
        />

        <input
          type="hidden"
          name="ordinalOptions"
          value={JSON.stringify(
            ordinalOptions
          )}
        />

        <p className="text-sm text-amber-300">
          Esta definición puede
          estar asociada a{" "}
          {kpi.associationCount}{" "}
          partida(s). Los cambios
          semánticos requieren
          revisar sus valores.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            Clave

            <input
              className={field}
              name="key"
              defaultValue={
                kpi.key
              }
              required
              maxLength={64}
            />
          </label>

          <label>
            Nombre

            <input
              className={field}
              name="name"
              defaultValue={
                kpi.name
              }
              required
              maxLength={120}
            />
          </label>

          <label>
            Unidad / escala

            <input
              className={field}
              name="unit"
              defaultValue={
                kpi.unit
              }
              required
              maxLength={40}
            />
          </label>

          <label>
            Tipo de valor

            <select
              className={field}
              value={
                valueType
              }
              onChange={(
                event
              ) =>
                changeType(
                  event.target
                    .value as ValueType
                )
              }
            >
              <option value="numeric">
                Numérico
              </option>

              <option value="ordinal">
                Por niveles
              </option>
            </select>
          </label>

          {valueType ===
            "numeric" && (
            <label>
              Decimales permitidos

              <input
                className={
                  field
                }
                name="precision"
                type="number"
                min={0}
                max={6}
                step={1}
                required
                defaultValue={
                  kpi.precision
                }
              />
            </label>
          )}
        </div>

        {valueType ===
          "ordinal" && (
          <div className="space-y-3 rounded-xl border border-[#2F3D4C] p-4">
            <div>
              <p className="font-bold">
                Niveles
              </p>

              <p className="text-xs text-[#9FB0C2]">
                La clave es el
                valor técnico
                guardado. La
                etiqueta es lo
                que verá el
                usuario.
              </p>
            </div>

            {ordinalOptions.map(
              (
                option,
                index
              ) => (
                <div
                  key={index}
                  className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
                >
                  <input
                    className={
                      field
                    }
                    required
                    value={
                      option.key
                    }
                    placeholder="clave"
                    onChange={(
                      event
                    ) =>
                      updateOption(
                        index,
                        "key",
                        event.target
                          .value
                      )
                    }
                  />

                  <input
                    className={
                      field
                    }
                    required
                    value={
                      option.label
                    }
                    placeholder="Etiqueta"
                    onChange={(
                      event
                    ) =>
                      updateOption(
                        index,
                        "label",
                        event.target
                          .value
                      )
                    }
                  />

                  <button
                    type="button"
                    className="rounded-xl border border-red-400/30 px-3 py-2 text-sm text-red-300"
                    onClick={() =>
                      removeOption(
                        index
                      )
                    }
                  >
                    Quitar
                  </button>
                </div>
              )
            )}

            <button
              type="button"
              className="rounded-xl border border-[#2F3D4C] px-3 py-2 text-sm"
              onClick={
                addOption
              }
            >
              + Agregar nivel
            </button>
          </div>
        )}

        {valueType ===
          "numeric" && (
          <label className="block">
            <input
              type="checkbox"
              name="allowsNegative"
              defaultChecked={
                kpi.allowsNegative
              }
            />{" "}
            Permitir negativos
          </label>
        )}

        <label className="block">
          <input
            type="checkbox"
            name="defaultRequired"
            defaultChecked={
              kpi.required
            }
          />{" "}
          Obligatorio por defecto
          al agregar a otras
          partidas
        </label>

        <p className="text-xs text-[#9FB0C2]">
          Este valor por defecto
          no cambia la
          obligatoriedad de las
          asociaciones ya
          existentes.
        </p>

        <label className="block text-sm">
          <input
            type="checkbox"
            name="confirmed"
            required
          />{" "}
          Confirmo el alcance del
          cambio y que revisaré
          los valores existentes.
        </label>
      </Operation>
    </Shell>
  );
}

function description(
  kpi: CatalogKpi
) {
  if (
    kpi.valueType ===
    "ordinal"
  ) {
    return `${kpi.name} · por niveles`;
  }

  return `${kpi.name} · ${kpi.unit}`;
}

// #174: the KPIs of this game as compact rows: name and unit, the "Obligatorio" switch (saved with one tap) and "⋯"
// with "Editar definición" and "Quitar de esta partida". The inherited ones are configured above (SourceKpiConfiguration).
export function KpiManagement({
  gameId,
  data,
}: {
  gameId: string;
  data: PreparationData;
}) {
  const own = data.definitions.filter(definition => !data.predecessor.some(k => k.id === definition.id));
  if (!own.length) return null;
  return <ul className="mt-4 space-y-2" aria-label="KPIs de esta partida">
    {own.map(definition => {
      const kpi = data.catalog.find(candidate => candidate.id === definition.id)!;
      const panels: RowPanel[] = [
        kpi.canManage
          ? { key: "edit", label: "Editar definición", content: <Editor kpi={kpi} gameId={gameId} data={data} bare /> }
          : { key: "edit", label: "Ver definición", content: <p className="mt-2 text-sm text-[#9FB0C2]">Definición protegida por uso histórico o por una partida no editable.</p> },
        { key: "remove", label: "Quitar de esta partida", danger: true, content: <Operation gameId={gameId} data={data} kpiId={definition.id} operation="remove_kpi" label="Confirmar: quitar de esta partida">
          <p className="text-sm text-[#C2CDD8]">Se quitarán la asociación y su valor de preparación, si existe. El catálogo y las otras partidas se conservan.</p>
          <label className="flex gap-2 text-sm"><input type="checkbox" name="confirmed" required /> Confirmo quitar este KPI y su valor de esta partida.</label>
        </Operation> },
      ];
      return <CompactRow key={definition.id} title={definition.name} meta={kpiMeta(definition)} menuLabel={`Acciones de ${definition.name}`} panels={panels}
        aside={<KpiRequiredSwitch gameId={gameId} data={data} kpiId={definition.id} required={definition.required} />} />;
    })}
  </ul>;
}

function kpiMeta(definition: PreparationData["definitions"][number]) {
  return definition.valueType === "ordinal"
    ? `Por niveles · ${definition.ordinalOptions.map(option => option.label).join(" · ")}`
    : `${definition.unit} · ${definition.precision} decimales`;
}

// #174: "Obligatorio" saved with one tap: the same "set_required" the old "Guardar obligatoriedad" form sent.
function KpiRequiredSwitch({ gameId, data, kpiId, required }: { gameId: string; data: PreparationData; kpiId: string; required: boolean }) {
  return <SaveSwitch label="Obligatorio" checked={required} action={next => {
    const form = new FormData();
    for (const [key, value] of Object.entries({ gameId, kpiId, operation: "set_required", operationId: crypto.randomUUID(), revision: String(data.revision), catalogToken: data.catalogToken })) form.set(key, value);
    if (next) form.set("required", "on");
    return manageKpiAction({}, form);
  }} />;
}

// #174: "+ Agregar KPI" in one place: from the campaign catalog when it has KPIs this game does not use (with the
// catalog administration folded below), otherwise straight to creating one. No empty sections.
export function AddKpi({ gameId, data }: { gameId: string; data: PreparationData }) {
  const available = data.catalog.filter(kpi => kpi.active && !data.predecessor.some(previous => previous.id === kpi.id) && !data.definitions.some(definition => definition.id === kpi.id));
  const unused = data.catalog.filter(kpi => kpi.canManage && !data.definitions.some(definition => definition.id === kpi.id));
  const [mode, setMode] = useState<"catalog" | "new">(available.length ? "catalog" : "new");
  const [chosen, setChosen] = useState(available[0]?.id ?? "");
  const selected = available.find(kpi => kpi.id === chosen);
  const tab = (key: "catalog" | "new", label: string) => <button type="button" role="tab" aria-selected={mode === key} onClick={() => setMode(key)}
    className={`flex-1 rounded-lg px-3 py-2 text-sm font-bold ${mode === key ? "bg-[#38BDF8]/15 text-[#7DD3FC]" : "text-[#C2CDD8] hover:bg-[#263344]"}`}>{label}</button>;
  return <div>
    {available.length > 0 && <div role="tablist" aria-label="Cómo agregar" className="mb-4 flex gap-1 rounded-xl border border-[#2F3D4C] bg-[#121A24] p-1">
      {tab("catalog", `Del catálogo (${available.length})`)}{tab("new", "Crear uno nuevo")}
    </div>}
    {mode === "catalog" && available.length > 0 ? <>
      <label className="block text-sm font-semibold text-[#C2CDD8]">KPI del catálogo de la campaña
        <select className={`${field} mt-1.5 font-normal`} value={chosen} onChange={event => setChosen(event.target.value)}>
          {available.map(kpi => <option key={kpi.id} value={kpi.id}>{description(kpi)}</option>)}
        </select>
      </label>
      {selected && <Operation key={selected.id} gameId={gameId} data={data} kpiId={selected.id} operation="add_kpi" label="Agregar a esta partida">
        <label className="flex gap-2 text-sm"><input type="checkbox" name="required" defaultChecked={selected.required} /> Obligatorio en esta partida</label>
      </Operation>}
      {unused.length > 0 && <details className="mt-5 border-t border-[#2F3D4C] pt-3">
        <summary className="cursor-pointer text-sm font-semibold text-[#7DD3FC]">Administrar el catálogo ({unused.length})</summary>
        {unused.map(kpi => <div className="mt-3 rounded-xl border border-[#2F3D4C] p-3" key={kpi.id}>
          <p className="text-sm font-semibold">{description(kpi)}</p>
          <Editor kpi={kpi} gameId={gameId} data={data} />
          {kpi.associationCount === 0 && <details className="mt-2">
            <summary className="cursor-pointer text-sm text-[#F4A3A3]">Eliminar del catálogo</summary>
            <Operation gameId={gameId} data={data} kpiId={kpi.id} operation="delete_kpi" label="Eliminar del catálogo">
              <label className="flex gap-2 text-sm"><input type="checkbox" name="confirmed" required /> Confirmo eliminar esta definición sin asociaciones ni uso histórico.</label>
            </Operation>
          </details>}
        </div>)}
      </details>}
    </> : <KpiDefinitionForm gameId={gameId} revision={data.revision} catalogToken={data.catalogToken} bare />}
  </div>;
}
