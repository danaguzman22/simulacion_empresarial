// #129: rules of the home page (pure, covered by unit tests).
export type Door = { key: "participant" | "admin"; title: string; description: string; action: string; href: string; image: string; primary: boolean };

// D-31: two doors. Entering through one does not grant permissions.
// #141: they live on their own screen, "¿Cómo querés entrar?" (/ingresar), each card with its image on top.
export const doors: Door[] = [
  { key: "participant", title: "Participante", description: "Jugás en un equipo: tu ficha, tus habilidades y el dashboard de la partida.", action: "Entrar como participante", href: "/login/alumno", image: "/ingreso/elegir-participante.webp", primary: true },
  { key: "admin", title: "Administración", description: "Para Masters, docentes e instituciones: preparás las empresas y campañas y conducís las partidas.", action: "Entrar a administración", href: "/login/master", image: "/ingreso/elegir-administracion.webp", primary: false },
];

// #141: every "Ingresar" of the home page goes to the screen with the two doors.
export const enterHref = "/ingresar";

// D-51: with SIGNUP_ENABLED=false nobody registers; the home page explains how to get an account instead.
export function signupOption(open: boolean) {
  return open
    ? { kind: "register" as const, label: "Registrarse", href: "/login/alumno?registro=1" }
    : { kind: "invitation" as const, label: "Acceso por invitación", note: "Pedile tu usuario a quien organiza la simulación: tu docente o tu institución." };
}

// The old address of the doors (?ingresar=1, inside the home page) now redirects to /ingresar; only "1" counts.
export function showDoors(value: unknown) {
  return value === "1";
}

// Where "Continuar" goes for someone already signed in: the Panel for staff, otherwise the participant's area.
export function continueHref(panel: boolean) {
  return panel ? "/master" : "/alumno";
}

// With a session the home page is a short welcome. The discreet extra links appear only when they apply: the
// participant's area for staff (the Panel is their main door) and NEXUS administration for its admins.
export function sessionLinks(panel: boolean, nexusAdmin: boolean) {
  return [
    ...(panel ? [{ label: "Entrar como participante", href: "/alumno" }] : []),
    ...(nexusAdmin ? [{ label: "Administración de NEXUS", href: "/nexus" }] : []),
  ];
}
