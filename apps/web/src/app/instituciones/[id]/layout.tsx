import type { ReactNode } from "react";
import { UserBar } from "@/features/session/components/UserBar";

// #72: the institution detail (admins) with the user bar, as before #165.
export default function InstitutionDetailLayout({ children }: { children: ReactNode }) {
  return <><UserBar area="admin" />{children}</>;
}
