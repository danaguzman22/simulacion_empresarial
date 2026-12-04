import Image from "next/image";
import Link from "next/link";
import { Activity, ArrowRight, Gauge, Users } from "lucide-react";
import { dark } from "@/components/shared/dark-theme";
import { signupEnabled } from "@/features/auth/domain/signup";
import { isTeacherAccount } from "@/features/auth/repositories/teacher-access.repository";
import { continueHref, doors, sessionLinks, showDoors, signupOption } from "@/features/home/domain/home";
import styles from "@/features/home/components/home.module.css";
import { getSession } from "@/features/session/application/get-session";
import { signOut } from "@/features/session/application/session-actions";
import { roleLabel } from "@/features/session/domain/session";
import { readBestCampaignRole } from "@/features/session/repositories/session.repository";

export const dynamic = "force-dynamic";

const features = [
  { icon: Users, title: "Roles por departamento", text: "Cada equipo es un departamento con su ficha: modificadores, habilidades con usos limitados y un objetivo secreto que solo ve el equipo." },
  { icon: Activity, title: "Decisiones en tiempo real", text: "Las rondas corren con reloj. Una decisión a tiempo cuida el inventario; una tarde, estira el lead time." },
  { icon: Gauge, title: "Indicadores en vivo", text: "El dashboard muestra al instante fondos, inventario, lead time y satisfacción, con el muro de avisos de la partida." },
];
const steps = [
  { title: "Formá tu equipo", text: "El Master asigna tu departamento y recibís tu ficha." },
  { title: "Tomá decisiones", text: "En cada ronda usan habilidades, negocian con otras áreas y responden a las situaciones del Master." },
  { title: "Alcanzá los objetivos", text: "Al cierre se evalúan las metas de la empresa y los objetivos de cada departamento." },
];

// #129: the home page in the dark neutral theme. Hero with the night-office image as background and the NEXUS
// logotype; "Ingresar" opens the two doors (D-31); "Registrarse" only with the sign-up open, otherwise "Acceso por
// invitación" (D-51). With a session there is no presentation: a short welcome with "Ir a mi panel" and Cerrar sesión (D-40).
export default async function Home({ searchParams }: { searchParams: Promise<{ ingresar?: string }> }) {
  const session = await getSession();
  // #72: with a session, the home page says who is here instead of showing the doors as if nobody were.
  const panel = session ? await isTeacherAccount(session.userId) : false;
  const label = !session ? "" : panel
    ? roleLabel({ area: "panel", active: session.active, bestRole: session.active?.role === "teacher" ? null : await readBestCampaignRole(session.userId, session.active?.id ?? null) })
    : roleLabel({ area: "participant", active: session.active });
  const signup = signupOption(signupEnabled(process.env.SIGNUP_ENABLED));
  const choosing = !session && showDoors((await searchParams).ingresar);
  const enter = "/?ingresar=1#ingresar";
  const button = `inline-flex items-center justify-center gap-2 rounded-xl font-black ${dark.primary} ${dark.focus}`;
  const outline = `items-center justify-center rounded-xl border-2 border-[#2F3D4C] font-bold text-[#E6EDF3] hover:bg-[#263344] ${dark.focus}`;
  // On the phone the header keeps only "Ingresar"; the invitation line is under the big button.
  const headerOutline = `${outline} hidden min-h-11 px-4 text-sm sm:inline-flex`;

  const logo = <Link href="/" className={`rounded ${dark.focus}`}><Image src="/dashboard/logo-claro.webp" alt="NEXUS" width={1200} height={405} loading="eager" className="h-auto w-[112px] md:w-[136px]" /></Link>;

  if (session) return <div className={`flex min-h-svh flex-col font-sans ${dark.page}`}>
    <header className="border-b border-[#2F3D4C]"><div className="mx-auto flex max-w-6xl items-center px-4 py-3">{logo}</div></header>
    <main className={styles.welcome}>
      <div className={styles.welcomeImage} aria-hidden>
        <Image src="/portada/oficina-noche.webp" alt="" fill sizes="100vw" loading="eager" fetchPriority="low" />
        <div className={styles.welcomeShade} />
      </div>
      <div className={styles.welcomeContent}>
        <h1><Image src="/portada/nexus-logotipo-claro.webp" alt="NEXUS" width={1036} height={278} preload fetchPriority="high" className={styles.welcomeLogo} /></h1>
        <p className="mt-8 text-[clamp(1.375rem,3.5vw,1.875rem)] font-extrabold leading-tight [overflow-wrap:anywhere]">Ya ingresaste como {session.name}</p>
        <p className={`mt-2 text-base ${dark.soft}`}>{label}</p>
        <div className="mx-auto mt-8 flex max-w-xs flex-col gap-3">
          <Link href={continueHref(panel)} className={`${button} min-h-14 px-8 text-lg`}>Ir a mi panel <ArrowRight aria-hidden className="h-5 w-5" /></Link>
          <form action={signOut}><button className={`${outline} inline-flex min-h-12 w-full bg-[#121A24]/40`}>Cerrar sesión</button></form>
        </div>
        {sessionLinks(panel, session.nexusAdmin).map(link => <Link key={link.href} href={link.href} className={`mt-4 block text-sm font-semibold text-[#7DD3FC] hover:underline ${dark.focus}`}>{link.label}</Link>)}
      </div>
    </main>
  </div>;

  return <div className={`min-h-screen font-sans ${dark.page}`}>
    <header className="border-b border-[#2F3D4C]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        {logo}
        <nav aria-label="Acceso" className="flex items-center gap-2">
          {signup.kind === "register"
            ? <Link href={signup.href} className={headerOutline}>{signup.label}</Link>
            : <a href="#invitacion" title={signup.note} className={headerOutline}>{signup.label}</a>}
          <Link href={enter} className={`${button} min-h-11 px-5 text-sm`}>Ingresar</Link>
        </nav>
      </div>
    </header>

    <main>
      <section className={styles.hero}>
        <div className={styles.image} aria-hidden>
          {/* Background: loads without blocking the text (low fetch priority); the logotype has priority. */}
          <Image src="/portada/oficina-noche.webp" alt="" fill sizes="(max-width: 767px) 100vw, 73vw" loading="eager" fetchPriority="low" />
          <div className={styles.shade} />
        </div>
        <div className={`${styles.content} mx-auto max-w-6xl px-4`}>
          <div className={styles.text}>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#7DD3FC]">Simulación empresarial</p>
            <h1 className="mt-3 text-[clamp(2rem,4.5vw,3.25rem)] font-extrabold leading-[1.05]">
              Bienvenidos a
              <Image src="/portada/nexus-logotipo-claro.webp" alt="NEXUS" width={1036} height={278} preload fetchPriority="high" className={styles.logo} />
            </h1>
            <p className={`mt-6 text-base leading-7 ${dark.soft}`}>Tu equipo es un departamento de una empresa: Dirección, Finanzas, Operaciones o Comercial. Cada ronda deciden con el reloj en contra, ven cómo se mueven los fondos, el inventario y el lead time, y el Master conduce la partida con situaciones que cambian el juego.</p>
            <Link href={enter} className={`${button} mt-7 min-h-14 px-8 text-lg`}>Ingresar <ArrowRight aria-hidden className="h-5 w-5" /></Link>
            {signup.kind === "invitation"
              ? <p id="invitacion" className={`mt-4 max-w-md text-sm ${dark.muted}`}><b className="text-[#E6EDF3]">Acceso por invitación.</b> {signup.note}</p>
              : <p className={`mt-4 text-sm ${dark.muted}`}>¿No tenés cuenta? <Link href={signup.href} className="font-bold text-[#7DD3FC] hover:underline">Registrate</Link></p>}
          </div>
        </div>
      </section>

      {choosing && <section id="ingresar" aria-label="Elegí cómo entrar" className="mx-auto grid max-w-6xl gap-4 px-4 pb-10 sm:grid-cols-2">
        {doors.map(door => <Link key={door.key} href={door.href} className={`${dark.card} block p-6 hover:bg-[#263344] ${dark.focus}`}>
          <p className="text-lg font-extrabold">{door.title}</p>
          <p className={`mt-1 text-sm ${dark.muted}`}>{door.description}</p>
          <span className={`mt-4 flex min-h-11 items-center justify-center rounded-xl text-sm font-black ${door.primary ? dark.primary : "border-2 border-[#38BDF8] text-[#7DD3FC]"}`}>{door.action}</span>
        </Link>)}
      </section>}

      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-center text-2xl font-extrabold md:text-3xl">¿Qué ofrece NEXUS?</h2>
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => <li key={title} className={`${dark.card} p-6`}>
            <span className="grid h-12 w-12 place-items-center rounded-xl border border-[#2F3D4C] text-[#38BDF8]"><Icon aria-hidden className="h-6 w-6" strokeWidth={1.75} /></span>
            <h3 className="mt-4 text-lg font-extrabold">{title}</h3>
            <p className={`mt-2 text-sm leading-6 ${dark.muted}`}>{text}</p>
          </li>)}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-center text-2xl font-extrabold md:text-3xl">¿Cómo funciona?</h2>
        <ol className="relative mt-10 grid gap-8 md:grid-cols-3">
          <span aria-hidden className="absolute left-[16.6%] right-[16.6%] top-7 hidden h-px bg-[linear-gradient(90deg,#38BDF8,#2F3D4C)] md:block" />
          <span aria-hidden className="absolute bottom-10 left-7 top-7 w-px bg-[linear-gradient(180deg,#38BDF8,#2F3D4C)] md:hidden" />
          {steps.map((step, i) => <li key={step.title} className="relative flex gap-4 md:flex-col md:items-center md:text-center">
            <span className="relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 border-[#38BDF8] bg-[#121A24] text-xl font-black text-[#38BDF8]">{i + 1}</span>
            <div><h3 className="text-lg font-extrabold md:mt-4">{step.title}</h3><p className={`mt-1 text-sm leading-6 ${dark.muted}`}>{step.text}</p></div>
          </li>)}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 pt-6">
        <div className="relative overflow-hidden rounded-3xl border border-[#2F3D4C] bg-[linear-gradient(120deg,#0E3A5C_0%,#202B38_60%)] p-8 md:flex md:items-center md:justify-between md:p-10">
          <div aria-hidden className={`pointer-events-none absolute inset-0 ${styles.stripes}`} />
          <div className="relative"><p className="text-2xl font-extrabold md:text-3xl">¿Estás listo para el desafío?</p><p className={`mt-2 text-sm ${dark.soft}`}>Entrá con la cuenta que te dio tu docente o tu institución.</p></div>
          <Link href={enter} className={`${button} relative mt-5 min-h-14 px-8 text-lg md:mt-0`}>Ingresar <ArrowRight aria-hidden className="h-5 w-5" /></Link>
        </div>
      </section>
    </main>
  </div>;
}
