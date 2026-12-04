import { redirect } from "next/navigation";
import { dark } from "@/components/shared/dark-theme";
import { getSession } from "@/features/session/application/get-session";
import { signOut } from "@/features/session/application/session-actions";
import { DisplayNameForm } from "@/features/session/components/DisplayNameForm";

export const dynamic = "force-dynamic";

// Pilot front (#37): Cuenta. The name as it is shown (editable), the account e-mail, the active institution and
// "Cerrar sesión" (also in the user menu). Changing institution stays in the user menu.
export default async function AccountPage() {
  const session = await getSession();
  if (!session) redirect("/login/alumno");
  return <div className="mx-auto max-w-xl space-y-4">
    <h1 className="px-1 text-3xl font-extrabold">Cuenta</h1>
    <section className={`${dark.card} p-5`}>
      <h2 className="text-base font-extrabold">Tu nombre</h2>
      <DisplayNameForm current={session.name} />
    </section>
    <section className={`${dark.card} p-5`}>
      <dl className="space-y-3 text-sm">
        <div><dt className={dark.muted}>Correo</dt><dd className="font-semibold">{session.email ?? "—"}</dd></div>
        <div><dt className={dark.muted}>Institución activa</dt><dd className="font-semibold">{session.active?.name ?? "Sin institución"}</dd></div>
      </dl>
    </section>
    <form action={signOut}><button className={`min-h-11 w-full rounded-xl text-sm font-black ${dark.secondary} ${dark.focus}`}>Cerrar sesión</button></form>
  </div>;
}
