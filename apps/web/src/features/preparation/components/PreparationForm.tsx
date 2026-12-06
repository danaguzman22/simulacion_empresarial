"use client";

import {
  useActionState,
  useRef,
  useState,
} from "react";

import {
  savePreparationAction,
  type PreparationActionState,
} from "../application/preparation-actions";

import type {
  readPreparation,
} from "../repositories/preparation.repository";

import { gameNumber } from "@/features/games/domain/game";

export type PreparationData =
  Awaited<
    ReturnType<
      typeof readPreparation
    >
  >;

const initial:
  PreparationActionState = {};

const inputClass =
  "w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] px-3 py-2 text-[#E6EDF3] focus:outline-2 focus:outline-[#7DD3FC]";

export function PreparationForm({
  gameId,
  data,
}: {
  gameId: string;
  data: PreparationData;
}) {
  const [
    state,
    action,
    pending,
  ] = useActionState(
    savePreparationAction,
    initial
  );

  const operationId =
    useRef<string | null>(
      null
    );

  const [copy, setCopy] =
    useState(false);

  const [
    values,
    setValues,
  ] = useState<
    Record<string, string>
  >(
    Object.fromEntries(
      data.definitions.map(
        (definition) => [
          definition.id,

          data.values.find(
            (value) =>
              value.kpiId ===
              definition.id
          )?.value ?? "",
        ]
      )
    )
  );

  const missing =
    data.definitions.filter(
      (definition) =>
        definition.required &&
        !values[
          definition.id
        ]?.trim()
    );

  function updateValue(
    id: string,
    value: string
  ) {
    setValues(
      (current) => ({
        ...current,
        [id]: value,
      })
    );
  }

  if (data.predecessor?.length && !data.definitions.some(d => d.origin === "new")) return null;
  return (
    <form
      action={action}
      onSubmit={(
        event
      ) => {
        /*
         * Conservamos el mismo ID
         * si el navegador reintenta
         * exactamente la misma
         * operación.
         */
        operationId.current ??=
          crypto.randomUUID();

        const input =
          event.currentTarget.elements.namedItem(
            "operationId"
          ) as HTMLInputElement;

        input.value =
          operationId.current;
      }}
      onChange={() => {
        operationId.current =
          null;
      }}
      className="mt-5 space-y-5"
    >
      <input
        type="hidden"
        name="gameId"
        value={gameId}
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

      <input
        type="hidden"
        name="operation"
        value={
          copy
            ? "copy_snapshot"
            : "save_values"
        }
      />

      <fieldset
        disabled={pending}
        className="space-y-5"
      >
        {data.sources.length >
          0 && (
          <div className="space-y-3 rounded-xl border border-[#2F3D4C] p-4">
            <label className="flex gap-2">
              <input
                type="checkbox"
                checked={copy}
                onChange={(
                  event
                ) =>
                  setCopy(
                    event.target
                      .checked
                  )
                }
              />

              Copiar un cierre
              anterior
            </label>

            {copy && (
              <>
                <select
                  name="sourceId"
                  required
                  className={
                    inputClass
                  }
                  defaultValue=""
                >
                  <option
                    value=""
                    disabled
                  >
                    Seleccioná un
                    snapshot final
                  </option>

                  {data.sources.map(
                    (
                      source
                    ) => (
                      <option
                        key={
                          source.id
                        }
                        value={
                          source.id
                        }
                      >
                        Partida{" "}
                        {gameNumber(
                          source.sequence
                        )}
                        :{" "}
                        {
                          source.name
                        }
                      </option>
                    )
                  )}
                </select>

                <label className="flex gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="confirmCopy"
                    required
                  />

                  Confirmo reemplazar
                  los valores
                  preparados por una
                  copia del cierre
                  seleccionado.
                </label>
              </>
            )}
          </div>
        )}

        {/* #174: the initial values, one line per KPI, under their own title. */}
        {!copy && <h3 className="text-lg font-bold">Valores iniciales</h3>}
        {!copy &&
          data.definitions.map(
            (definition) => {
              const value =
                values[
                  definition.id
                ] ?? "";

              const configured =
                Boolean(
                  value.trim()
                );
              if (data.predecessor?.some(k => k.id === definition.id)) return <input key={definition.id} type="hidden" name={`value:${definition.id}`} value={value} />;

              return (
                <div
                  key={
                    definition.id
                  }
                  className="grid gap-x-4 gap-y-1 rounded-xl border border-[#2F3D4C] px-4 py-3 sm:grid-flow-dense sm:grid-cols-[minmax(0,1fr)_16rem] sm:items-center"
                >
                  <div className="sm:col-start-1">
                    <span className="font-bold">
                      {
                        definition.name
                      }
                    </span>

                    <span className="ml-2 text-sm text-[#9FB0C2]">
                      {definition.valueType ===
                      "numeric"
                        ? `${definition.unit} · ${definition.precision} decimales`
                        : `${definition.unit} · por niveles`}
                    </span>
                  </div>

                  {definition.origin === "new" && <p className="text-xs font-semibold text-[#7DD3FC] sm:col-start-1">Nuevo</p>}
                  {definition.inherited && (
                    <>
                      <p className="text-xs font-semibold text-[#7DD3FC] sm:col-start-1">
                        Heredado de {data.source?.name ?? "la partida anterior"}. Valor protegido.
                      </p>
                      <input type="hidden" name={`value:${definition.id}`} value={value} />
                    </>
                  )}
                  {definition.valueType ===
                  "ordinal" ? (
                    <select
                      disabled={definition.inherited}
                      name={`value:${definition.id}`}
                      value={
                        value
                      }
                      onChange={(
                        event
                      ) =>
                        updateValue(
                          definition.id,
                          event.target
                            .value
                        )
                      }
                      className={`${inputClass} mt-2 sm:col-start-2 sm:row-span-4 sm:row-start-1 sm:mt-0`}
                    >
                      <option value="">
                        Sin configurar
                      </option>

                      {definition.ordinalOptions.map(
                        (
                          option
                        ) => (
                          <option
                            key={
                              option.key
                            }
                            value={
                              option.key
                            }
                          >
                            {
                              option.label
                            }
                          </option>
                        )
                      )}
                    </select>
                  ) : (
                    <input
                      disabled={definition.inherited}
                      name={`value:${definition.id}`}
                      inputMode="decimal"
                      value={
                        value
                      }
                      onChange={(
                        event
                      ) =>
                        updateValue(
                          definition.id,
                          event.target
                            .value
                        )
                      }
                      placeholder="Sin configurar"
                      className={`${inputClass} mt-2 sm:col-start-2 sm:row-span-4 sm:row-start-1 sm:mt-0`}
                      maxLength={64}
                    />
                  )}

                  {definition.required && (
                    <span
                      className={`block text-xs sm:col-start-1 ${
                        configured
                          ? "text-[#9FB0C2]"
                          : "text-amber-300"
                      }`}
                    >
                      {configured
                        ? "Obligatorio"
                        : "Obligatorio pendiente"}
                    </span>
                  )}

                  {definition.valueType ===
                  "numeric" ? (
                    <span className="block text-xs text-[#9FB0C2] sm:col-start-1">
                      {definition.allowsNegative
                        ? "Admite valores negativos."
                        : "No admite valores negativos."}
                    </span>
                  ) : (
                    <span className="block text-xs text-[#9FB0C2] sm:col-start-1">
                      Seleccioná uno
                      de los niveles
                      definidos para
                      este KPI.
                    </span>
                  )}
                </div>
              );
            }
          )}

        {!copy && (
          <p className="text-sm text-[#9FB0C2]">
            {missing.length
              ? `Preparación incompleta: ${missing.length} KPI(s) obligatorio(s) pendiente(s).`
              : "Sin KPIs obligatorios pendientes."}

            {" "}

            Podés guardar una
            preparación incompleta.
            Un campo vacío no
            equivale a cero.

            {data.definitions.some(
              (definition) =>
                definition.valueType ===
                "numeric"
            ) &&
              " Para valores numéricos podés usar coma o punto decimal, sin separadores de miles."}
          </p>
        )}

        <button
          className="rounded-xl bg-[#38BDF8] px-4 py-3 font-bold text-[#0B1620] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#7DD3FC]"
          disabled={pending}
        >
          {pending
            ? "Guardando..."
            : copy
              ? "Copiar snapshot"
              : "Guardar preparación"}
        </button>
      </fieldset>

      {state.error && (
        <div
          role="alert"
          className="space-y-2 text-sm text-red-300"
        >
          <p>
            {state.error}
          </p>

          <button
            type="button"
            onClick={() =>
              window.location.reload()
            }
            className="underline"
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
