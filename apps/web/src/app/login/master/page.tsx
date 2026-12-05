import Link from "next/link";
import { backButtonClass } from "@/components/shared/Breadcrumbs";
import { signupEnabled } from "@/features/auth/domain/signup";

import {
  MasterLoginForm,
} from "@/components/auth/MasterLoginForm";

// #139: "Crear una cuenta" only with the sign-up open (D-51), like the participant login.
export default function MasterLoginPage() {
  const signupOpen = signupEnabled(process.env.SIGNUP_ENABLED);
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-5 py-10 text-white">

      <div className="w-full max-w-md">

        <Link href="/" className={`mb-8 ${backButtonClass}`}>← Volver a la portada</Link>

        <header className="mb-7">
          <p className="text-xs font-black uppercase tracking-[0.35em] text-sky-400">
            NEXUS
          </p>

          <h1 className="mt-3 text-4xl font-black tracking-tight">
            Acceso a NEXUS
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-400">
            Iniciá sesión con tu cuenta. Después verás los accesos que tenés habilitados.
          </p>
        </header>

        <section className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 shadow-2xl">
          <MasterLoginForm />
          {signupOpen && <Link className="mt-4 block text-sky-300" href="/login/alumno?registro=1">Crear una cuenta</Link>}
        </section>

      </div>

    </main>
  );
}