import Link from "next/link";
import { backButtonClass } from "@/components/shared/Breadcrumbs";
import { StudentLoginForm } from "@/features/auth/components/StudentLoginForm";
import { signupEnabled } from "@/features/auth/domain/signup";
// #129: "Registrarse" on the home page opens the form in sign-up mode (?registro=1), only while sign-up is open.
export default async function StudentLoginPage({ searchParams }: { searchParams: Promise<{ registro?: string }> }) {
  const open = signupEnabled(process.env.SIGNUP_ENABLED);
  return <main className="min-h-screen bg-slate-950 px-5 py-12 text-white"><div className="mx-auto max-w-md rounded-3xl border border-white/10 p-6"><Link href="/" className={`mb-6 ${backButtonClass}`}>← Volver a la portada</Link><StudentLoginForm signupOpen={open} startInSignup={open && (await searchParams).registro === "1"} /></div></main>;
}
