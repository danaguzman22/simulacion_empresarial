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
