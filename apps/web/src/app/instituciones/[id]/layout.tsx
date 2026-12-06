import type { ReactNode } from "react";
import { AppBar } from "@/components/shared/AppBar";
import { dark } from "@/components/shared/dark-theme";

// #72: the institution detail (admins). #170: dark neutral theme with the logo bar, like "Mis instituciones".
export default function InstitutionDetailLayout({ children }: { children: ReactNode }) {
  return <div className={`min-h-screen font-sans ${dark.page}`}><AppBar area="admin" />{children}</div>;
}
