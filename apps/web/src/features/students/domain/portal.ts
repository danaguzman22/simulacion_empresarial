// Participant portal (pilot front, #37 / #40): pure rules for "Mis partidas" and the navigation (bottom bar on the
// phone, tabs on the PC). No database here; covered by unit tests.
export type PortalTab = "partidas" | "ficha" | "dashboard" | "cuenta";
export type StatusTone = "active" | "draft" | "completed";
export type GameCardAction = { kind: "enter"; label: "Ingresar"; tab: "ficha" } | { kind: "result"; label: "Ver resultado"; tab: "dashboard" } | { kind: "pending" } | { kind: "none" };

// Each game status: its colored label and the one big button of the card.
export function gameCard(status: string): { label: string; tone: StatusTone; action: GameCardAction } {
  switch (status) {
    case "active": return { label: "Activa", tone: "active", action: { kind: "enter", label: "Ingresar", tab: "ficha" } };
    case "paused": return { label: "En pausa", tone: "active", action: { kind: "enter", label: "Ingresar", tab: "ficha" } };
    case "evaluation": return { label: "En evaluación", tone: "completed", action: { kind: "enter", label: "Ingresar", tab: "ficha" } };
    case "completed": return { label: "Finalizada", tone: "completed", action: { kind: "result", label: "Ver resultado", tab: "dashboard" } };
    case "draft": case "ready": return { label: "En preparación", tone: "draft", action: { kind: "pending" } };
    default: return { label: "Cancelada", tone: "completed", action: { kind: "none" } };
  }
}

// The game that "Mi ficha" and "Dashboard" open outside a game page: the most recent running one, else paused,
// in evaluation, or finished (the list comes newest first). None: those two tabs are shown disabled.
export function defaultPortalGame(games: Array<{ id: string; status: string }>) {
  for (const status of ["active", "paused", "evaluation", "completed"]) {
    const game = games.find(g => g.status === status);
    if (game) return game.id;
  }
  return null;
}

const GAME_PATH = /^\/alumno\/partidas\/([0-9a-f-]{36})(?:\/(ficha|dashboard))?\/?$/i;

// Where the person is (highlighted tab) and which game the game tabs point to: the open one, or the default.
export function portalLocation(pathname: string, defaultGameId: string | null): { active: PortalTab; gameId: string | null } {
  // #176: "Mis instituciones" belongs to the account: its bottom bar marks "Cuenta", not "Partidas".
  if (pathname.startsWith("/alumno/cuenta") || pathname.startsWith("/instituciones")) return { active: "cuenta", gameId: defaultGameId };
  const match = GAME_PATH.exec(pathname);
  if (match) return { active: match[2] === "dashboard" ? "dashboard" : "ficha", gameId: match[1] };
  return { active: "partidas", gameId: defaultGameId };
}

export function portalHref(tab: PortalTab, gameId: string | null) {
  if (tab === "partidas") return "/alumno";
  if (tab === "cuenta") return "/alumno/cuenta";
  return gameId ? `/alumno/partidas/${gameId}/${tab}` : null;
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || name;
}
