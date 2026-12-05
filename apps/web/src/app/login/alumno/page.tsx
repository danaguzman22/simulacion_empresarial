import { AuthShell } from "@/features/auth/components/AuthShell";
import { StudentLoginForm } from "@/features/auth/components/StudentLoginForm";
import { signupEnabled } from "@/features/auth/domain/signup";
// #129: "Registrarse" on the home page opens the form in sign-up mode (?registro=1), only while sign-up is open.
// #141: same screen as the administration login (AuthShell + AuthCard).
export default async function StudentLoginPage({ searchParams }: { searchParams: Promise<{ registro?: string }> }) {
  const open = signupEnabled(process.env.SIGNUP_ENABLED);
  return <AuthShell><StudentLoginForm signupOpen={open} startInSignup={open && (await searchParams).registro === "1"} /></AuthShell>;
}
