// #9: what the Panel shows first. Whoever can create companies (teacher or admin of the active institution) gets the
// form; whoever cannot gets a short notice on how to ask for it instead. Campaigns shared with the person (Co-Master,
// Observador, or Master in someone else's company) come first when the person cannot create companies.
export type PanelLayout = { createForm: boolean; createNotice: boolean; companies: boolean; shared: boolean; sharedFirst: boolean };

export function panelLayout(input: { canCreate: boolean; companies: number; shared: number }): PanelLayout {
  return {
    createForm: input.canCreate,
    createNotice: !input.canCreate,
    companies: input.canCreate || input.companies > 0,
    shared: input.shared > 0,
    sharedFirst: input.shared > 0 && !input.canCreate,
  };
}

export const createCompanyNotice = "Para crear empresas, pedile a un admin de tu institución que te habilite (\"Habilitar creación de empresas\").";

// Pilot front: the Panel's tabs. Both only when there are shared campaigns and the companies section exists;
// otherwise a single view. The default is the layout's main section; ?vista= picks one of the available ones.
export type PanelView = "campanas" | "empresas";
export function panelView(layout: PanelLayout, requested: unknown): { tabs: PanelView[]; current: PanelView } {
  const tabs: PanelView[] = [...(layout.shared ? ["campanas" as const] : []), ...(layout.companies ? ["empresas" as const] : [])];
  const fallback: PanelView = layout.sharedFirst || !layout.companies ? "campanas" : "empresas";
  const current = tabs.includes(requested as PanelView) ? requested as PanelView : tabs.includes(fallback) ? fallback : (tabs[0] ?? "empresas");
  return { tabs, current };
}
