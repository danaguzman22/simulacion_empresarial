// #129: rules of the home page (pure, covered by unit tests).
export type Door = { key: "participant" | "admin"; title: string; description: string; action: string; href: string; primary: boolean };

// D-31: two doors. Entering through one does not grant permissions.
export const doors: Door[] = [
  { key: "participant", title: "Participante", description: "Tus partidas, tu ficha y el dashboard.", action: "Entrar como participante", href: "/login/alumno", primary: true },
  { key: "admin", title: "Administración", description: "Docentes, Masters e instituciones.", action: "Entrar a administración", href: "/login/master", primary: false },
];

// D-51: with SIGNUP_ENABLED=false nobody registers; the home page explains how to get an account instead.
export function signupOption(open: boolean) {
  return open
    ? { kind: "register" as const, label: "Registrarse", href: "/login/alumno?registro=1" }
    : { kind: "invitation" as const, label: "Acceso por invitación", note: "Pedile tu usuario a quien organiza la simulación: tu docente o tu institución." };
}

// "Ingresar" opens the choice of door (?ingresar=1) on the same page; only "1" counts.
export function showDoors(value: unknown) {
  return value === "1";
}

// Where "Continuar" goes for someone already signed in: the Panel for staff, otherwise the participant's area.
export function continueHref(panel: boolean) {
  return panel ? "/master" : "/alumno";
}
