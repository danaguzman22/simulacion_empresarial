"use client";

import {
  useActionState,
} from "react";

import {
  signInMaster,
  type SignInMasterState,
} from "@/features/auth/application/sign-in-master";
import { authButton, authError, authField, authLabel } from "@/features/auth/components/AuthCard";

const initialState: SignInMasterState = {};

// #141: the same fields and button as the participant login.
export function MasterLoginForm() {
  const [
    state,
    formAction,
    pending,
  ] = useActionState(
    signInMaster,
    initialState
  );

  return (
    <form
      action={formAction}
      className="space-y-4"
    >

      <label className={authLabel}>
        Correo
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="nombre@ejemplo.com"
          className={authField}
        />
      </label>

      <label className={authLabel}>
        Contraseña
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          placeholder="••••••••"
          className={authField}
        />
      </label>

      {state.error && (
        <p role="status" className={authError}>
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className={authButton}
      >
        {pending
          ? "Ingresando…"
          : "Ingresar"}
      </button>

    </form>
  );
}
