import type { ReactNode } from "react";

// #72: institution screens. #165: "Mis instituciones" (secciones) has its own top bar with the logo; the institution
// detail keeps the user bar in its own layout.
export default function InstitutionsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
