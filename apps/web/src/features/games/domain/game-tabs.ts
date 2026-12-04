import type { GameStatus } from "./game";

export type GameTab = "kpis" | "tiempos" | "metas" | "reglas" | "fichas" | "equipos" | "dashboard" | "control" | "registros" | "evaluacion";

export const gameTabLabels: Record<GameTab, string> = {
  kpis: "KPIs",
  tiempos: "Tiempos",
  metas: "Metas",
  reglas: "Reglas",
  fichas: "Fichas",
  equipos: "Equipos",
  dashboard: "Dashboard",
  control: "Control",
  registros: "Registros",
  evaluacion: "Evaluación",
};

const preparationTabs: GameTab[] = ["kpis", "tiempos", "metas", "reglas", "fichas", "equipos"];
const playingTabs: GameTab[] = ["dashboard", "control", "metas", "reglas", "fichas", "equipos", "registros"];

export function isPreparationStatus(status: GameStatus) {
  return status === "draft" || status === "ready";
}

const observerTabs: GameTab[] = ["dashboard", "registros"];

function statusTabs(status: GameStatus): GameTab[] {
  if (isPreparationStatus(status)) return preparationTabs;
  if (status === "active" || status === "paused") return playingTabs;
  if (status === "evaluation" || status === "completed") return [...playingTabs, "evaluacion"];
  return ["registros"];
}

// Which tabs exist depends on the game status and, since #9 (D-52), on the role: the Observer only has Dashboard
// and Registros (just Registros while the game is in preparation). Each tab's component still applies its own
// server rules.
export function gameTabsFor(status: GameStatus, role?: string): GameTab[] {
  const tabs = statusTabs(status);
  if (role !== "observer") return tabs;
  const visible = tabs.filter(tab => observerTabs.includes(tab));
  return visible.length ? visible : ["registros"];
}

export function defaultGameTab(status: GameStatus, role?: string): GameTab {
  if (role !== "observer" && (status === "evaluation" || status === "completed")) return "evaluacion";
  return gameTabsFor(status, role)[0];
}

export function isGameTab(value: string): value is GameTab {
  return Object.prototype.hasOwnProperty.call(gameTabLabels, value);
}
