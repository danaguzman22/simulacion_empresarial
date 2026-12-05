// #116: sign-up can be closed (pilot with invited accounts). The real barrier is Supabase Auth's "Allow new users to
// sign up"; SIGNUP_ENABLED=false only hides "Crear mi cuenta" and refuses on the server, so nobody gets a form that fails.
// Open unless it says exactly "false" (local development keeps working without the variable).
export function signupEnabled(value: string | undefined) {
  return value?.trim().toLowerCase() !== "false";
}

export const signupClosedMessage = "El registro de cuentas está cerrado. Pedile tu cuenta a quien organiza.";
