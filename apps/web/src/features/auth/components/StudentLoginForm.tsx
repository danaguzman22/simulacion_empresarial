"use client";
import { useActionState, useState } from "react";
import { studentAuth, type StudentAuthState } from "../application/student-auth";
import { AuthCard, authButton, authError, authField, authLabel, authLink, authNotice, noAccountNote } from "./AuthCard";
// #116: without sign-up (signupOpen false) only the login is shown.
// #141: the same card as the administration login; with the sign-up closed it says who gives the accounts.
export function StudentLoginForm({ signupOpen = true, startInSignup = false }: { signupOpen?: boolean; startInSignup?: boolean }) {
  const [register, setRegister] = useState(signupOpen && startInSignup);
  const [state, action, pending] = useActionState(studentAuth, { message: "" } as StudentAuthState);
  const footer = !signupOpen ? noAccountNote
    : register ? <button type="button" className={authLink} disabled={pending} onClick={() => setRegister(false)}>Ya tengo cuenta: iniciar sesión</button>
    : <>¿No tenés cuenta? <button type="button" className={authLink} disabled={pending} onClick={() => setRegister(true)}>Crear mi cuenta</button></>;
  return <AuthCard kicker="Participante" title={register ? "Crear cuenta de NEXUS" : "Ingresar a NEXUS"} intro={register ? undefined : "Entrá con el correo y la contraseña que te dieron."} footer={footer}>
    <form action={action} className="space-y-4"><input type="hidden" name="operation" value={register ? "register" : "login"} />
      {register && <label className={authLabel}>Nombre<input name="displayName" required maxLength={160} autoComplete="name" className={authField} /></label>}
      <label className={authLabel}>Correo<input type="email" name="email" required maxLength={254} autoComplete="email" placeholder="nombre@ejemplo.com" className={authField} /></label>
      <label className={authLabel}>Contraseña<input type="password" name="password" required minLength={register ? 8 : 1} maxLength={256} autoComplete={register ? "new-password" : "current-password"} placeholder="••••••••" className={authField} /></label>
      {state.message && <p role="status" className={state.notice ? authNotice : authError}>{state.message}</p>}
      <button disabled={pending} className={authButton}>{pending ? (register ? "Procesando…" : "Ingresando…") : register ? "Registrarme" : "Ingresar"}</button>
    </form>
  </AuthCard>;
}
