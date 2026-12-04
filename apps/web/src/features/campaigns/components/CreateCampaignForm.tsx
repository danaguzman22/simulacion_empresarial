"use client";

import { useActionState } from "react";
import {
  createCampaignAction,
  type CreateCampaignState,
} from "../application/create-campaign";

const initialState: CreateCampaignState = {};

export function CreateCampaignForm({ companyId }: { companyId: string }) {
  const [state, formAction, pending] = useActionState(
    createCampaignAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="companyId" value={companyId} />

      <div>
        <label htmlFor="campaign-name" className="mb-2 block text-sm font-bold text-[#E6EDF3]">
          Nombre de la campaña
        </label>
        <input
          id="campaign-name"
          name="name"
          required
          minLength={2}
          placeholder="Ej: Comisión 2026"
          className="w-full rounded-2xl border border-[#2F3D4C] bg-[#121A24] px-4 py-3.5 text-[#E6EDF3] outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/20"
        />
      </div>

      <div>
        <label htmlFor="campaign-description" className="mb-2 block text-sm font-bold text-[#E6EDF3]">
          Descripción
        </label>
        <textarea
          id="campaign-description"
          name="description"
          rows={3}
          placeholder="Descripción opcional..."
          className="w-full resize-none rounded-2xl border border-[#2F3D4C] bg-[#121A24] px-4 py-3.5 text-[#E6EDF3] outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/20"
        />
      </div>

      {state.error && (
        <p role="alert" className="rounded-2xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-200">
          {state.success}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-2xl bg-[#38BDF8] px-5 py-3.5 font-black text-[#0B1620] transition hover:bg-[#7DD3FC] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7DD3FC] disabled:cursor-wait disabled:opacity-50"
      >
        {pending ? "Creando..." : "Crear campaña"}
      </button>
    </form>
  );
}
