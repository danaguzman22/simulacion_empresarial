import Link from "next/link";
import { AuthCard, authLink, noAccountNote } from "@/features/auth/components/AuthCard";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { signupEnabled } from "@/features/auth/domain/signup";

import {
  MasterLoginForm,
} from "@/components/auth/MasterLoginForm";

// #139: "Crear una cuenta" only with the sign-up open (D-51), like the participant login.
// #141: same screen as the participant login (AuthShell + AuthCard).
export default function MasterLoginPage() {
  const signupOpen = signupEnabled(process.env.SIGNUP_ENABLED);
  return (
    <AuthShell>
      <AuthCard
        kicker="Administración"
        title="Ingresar a NEXUS"
        intro="Para quienes organizan: docentes, Master y Co-Master."
        footer={signupOpen
          ? <>¿No tenés cuenta? <Link className={authLink} href="/login/alumno?registro=1">Crear una cuenta</Link></>
          : noAccountNote}
      >
        <MasterLoginForm />
      </AuthCard>
    </AuthShell>
  );
}
