import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, ArrowRight, Gauge, Users } from "lucide-react";
import { dark } from "@/components/shared/dark-theme";
import { signupEnabled } from "@/features/auth/domain/signup";
import { isTeacherAccount } from "@/features/auth/repositories/teacher-access.repository";
import { continueHref, enterHref, sessionLinks, showDoors, signupOption } from "@/features/home/domain/home";
import styles from "@/features/home/components/home.module.css";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { getSession } from "@/features/session/application/get-session";
import { signOut } from "@/features/session/application/session-actions";
import { roleLabel } from "@/features/session/domain/session";
import { readBestCampaignRole } from "@/features/session/repositories/session.repository";

export const dynamic = "force-dynamic";

// #148: the home page texts, approved by Dana word for word.
const about = [
  "NEXUS nació en un grupo de investigación de la UTN Facultad Regional San Rafael con una idea simple: la gestión de una empresa se entiende mejor cuando se vive desde adentro. Por eso combina juego de rol, simulación e indicadores de gestión, y pone a cada participante en el lugar de un área de la organización, con sus objetivos, sus recursos y sus tensiones con las demás.",
  "En cada partida, los equipos negocian, cooperan y compiten por los mismos recursos, mientras el Master conduce la historia con situaciones que cambian el rumbo. Fondos, inventario, lead time: todo reacciona a cada decisión, y el dashboard lo muestra en tiempo real para que todos vean el efecto de lo que hicieron.",
  "Detrás de cada ronda hay herramientas de gestión y mejora continua puestas en práctica, no solo explicadas. Al final, lo que queda no es la teoría memorizada, sino la experiencia de haber tomado la decisión.",
];
const features = [
  { icon: Users, title: "Tu rol, tu estrategia", text: "Cada equipo recibe la ficha de su área, con sus habilidades, sus límites y un objetivo secreto que solo ustedes conocen. Saber cuándo usar cada carta es parte del juego." },
  { icon: Activity, title: "Decisiones contra el reloj", text: "Las rondas tienen tiempo, los recursos no alcanzan para todos y siempre aparece un imprevisto. Hay que negociar, priorizar y decidir antes de que se termine el período." },
  { icon: Gauge, title: "Resultados a la vista", text: "El dashboard muestra al instante cómo se mueven los fondos, el inventario y el lead time, y el muro avisa cada novedad para que todos estén al tanto." },
];
const steps = [
  { title: "Recibí tu área", text: "Quien conduce la simulación te asigna a un equipo y a un área de la empresa. Ahí te espera tu ficha." },
  { title: "Jugá cada ronda", text: "Usen sus habilidades, negocien con las otras áreas y respondan a las situaciones que plantea el Master." },
  { title: "Alcancen los objetivos", text: "Al cierre se evalúan las metas de la empresa y los objetivos de cada área. ¿Cumplieron el suyo sin perjudicar al resto?" },
];

// #129: the home page in the dark neutral theme. Hero with the night-office image as background and the NEXUS
// logotype; "Ingresar" goes to "¿Cómo querés entrar?" (/ingresar, #141) with the two doors (D-31); "Registrate" only with the
// sign-up open, otherwise "Acceso por invitación" (D-51). With a session there is no presentation: a short welcome with
// "Ir a mi panel" and Cerrar sesión (D-40).
export default async function Home({ searchParams }: { searchParams: Promise<{ ingresar?: string }> }) {
  const session = await getSession();
  // #72: with a session, the home page says who is here instead of showing the doors as if nobody were.
  const panel = session ? await isTeacherAccount(session.userId) : false;
  const label = !session ? "" : panel
    ? roleLabel({ area: "panel", active: session.active, bestRole: session.active?.role === "teacher" ? null : await readBestCampaignRole(session.userId, session.active?.id ?? null) })
    : roleLabel({ area: "participant", active: session.active });
  const signup = signupOption(signupEnabled(process.env.SIGNUP_ENABLED));
  // #141: the old address of the doors goes to their own screen.
  if (!session && showDoors((await searchParams).ingresar)) redirect(enterHref);
  const enter = enterHref;
  const button = `inline-flex items-center justify-center gap-2 rounded-xl font-black ${dark.primary} ${dark.focus}`;
  const outline = `items-center justify-center rounded-xl border-2 border-[#2F3D4C] font-bold text-[#E6EDF3] hover:bg-[#263344] ${dark.focus}`;

  // #161: the line between sections: thin, #2F3D4C, as wide as the content and fading at both ends.
  const line = <div aria-hidden className="h-px bg-[linear-gradient(90deg,transparent,#2F3D4C_20%,#2F3D4C_80%,transparent)]" />;
  const divider = <div className="mx-auto max-w-6xl px-4 min-[1600px]:max-w-[84rem]">{line}</div>;
  // The sections stop below the fixed header when reached from the menu.
  const anchor = "scroll-mt-20";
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
    {/* #161: fixed header with the section menu; it hides while scrolling down and comes back when scrolling up. */}
    <HomeHeader logo={logo} />

    <main>
      <section className={styles.hero}>
        <div className={styles.image} aria-hidden>
          {/* Background: loads without blocking the text (low fetch priority); the logotype has priority. */}
          <Image src="/portada/oficina-noche.webp" alt="" fill sizes="100vw" loading="eager" fetchPriority="low" />
          <div className={styles.shade} />
        </div>
        <div className={`${styles.content} mx-auto max-w-6xl px-4 min-[1600px]:max-w-[84rem]`}>
          <div className={styles.text}>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#7DD3FC]">Simulación empresarial</p>
            <h1 className="mt-3 text-[clamp(2rem,4.5vw,3.25rem)] font-extrabold leading-[1.05]">
              Bienvenidos a
              <Image src="/portada/nexus-logotipo-claro.webp" alt="NEXUS" width={1036} height={278} preload fetchPriority="high" className={styles.logo} />
            </h1>
            <p className={`mt-6 text-base leading-7 ${dark.soft}`}><strong className="font-bold text-[#F5F8FB]">Aprendé a gestionar una empresa tomando decisiones de verdad.</strong> En NEXUS, tu equipo se convierte en un área de la organización, la que te asigne tu docente o quien conduzca la simulación, y cada ronda juega contra el reloj: negociar con las otras áreas, administrar recursos escasos y responder a imprevistos que nadie vio venir. Cada decisión mueve los indicadores de toda la empresa, y lo ves al instante.</p>
            <Link href={enter} className={`${button} mt-7 min-h-14 px-8 text-lg`}>Ingresar <ArrowRight aria-hidden className="h-5 w-5" /></Link>
            {signup.kind === "invitation"
              ? <p id="invitacion" className={`mt-4 max-w-md text-sm ${dark.muted}`}><b className="text-[#E6EDF3]">Acceso por invitación:</b> {signup.note}</p>
              : <p className={`mt-4 text-sm ${dark.muted}`}>¿No tenés cuenta? <Link href={signup.href} className="font-bold text-[#7DD3FC] hover:underline">Registrate</Link></p>}
          </div>
        </div>
      </section>

      {divider}

      <section id="que-es" className={`mx-auto max-w-6xl px-4 min-[1600px]:max-w-[84rem] py-10 ${anchor}`}>
        {/* #180: the left column weighs more and stays in view (sticky) while the paragraphs are read. */}
        <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-16">
          <div className="md:sticky md:top-24 md:self-start">
            <h2 className="text-2xl font-extrabold md:text-3xl">¿Qué es NEXUS?</h2>
            <p className="mt-4 text-[clamp(1.375rem,2.6vw,2rem)] font-extrabold leading-tight text-[#7DD3FC]">Gestión empresarial que se aprende viviéndola.</p>
          </div>
          <div className={`max-w-[36rem] space-y-6 text-base leading-7 ${dark.soft}`}>{about.map(text => <p key={text.slice(0, 24)}>{text}</p>)}</div>
        </div>
        <div className="mt-10">{line}</div>
        <p className="mt-8 text-center text-[clamp(1.25rem,2.6vw,1.75rem)] font-extrabold leading-snug text-[#7DD3FC]">Porque las decisiones se entienden mejor cuando se toman.</p>
      </section>

      {divider}

      <section id="que-ofrece" className={`mx-auto max-w-6xl px-4 min-[1600px]:max-w-[84rem] py-10 ${anchor}`}>
        <h2 className="text-center text-2xl font-extrabold md:text-3xl">¿Qué ofrece NEXUS?</h2>
        <p className={`mt-2 text-center text-base ${dark.soft}`}>Todo lo que necesita una simulación para sentirse real.</p>
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => <li key={title} className={`${dark.card} p-6`}>
            <span className="grid h-12 w-12 place-items-center rounded-xl border border-[#2F3D4C] text-[#38BDF8]"><Icon aria-hidden className="h-6 w-6" strokeWidth={1.75} /></span>
            <h3 className="mt-4 text-lg font-extrabold">{title}</h3>
            <p className={`mt-2 text-sm leading-6 ${dark.muted}`}>{text}</p>
          </li>)}
        </ul>
      </section>

      {divider}

      <section id="como-funciona" className={`mx-auto max-w-6xl px-4 min-[1600px]:max-w-[84rem] py-10 ${anchor}`}>
        <h2 className="text-center text-2xl font-extrabold md:text-3xl">¿Cómo funciona?</h2>
        <p className={`mt-2 text-center text-base ${dark.soft}`}>Tres pasos, una empresa entera en juego.</p>
        <ol className="relative mt-10 grid gap-8 md:grid-cols-3">
          {/* #180: 56 px circles with a soft light blue halo, a more visible light blue line and more contrast in the texts. */}
          <span aria-hidden className="absolute left-[16.6%] right-[16.6%] top-7 hidden h-0.5 bg-[linear-gradient(90deg,#38BDF8,#38BDF8_60%,#2F3D4C)] md:block" />
          <span aria-hidden className="absolute bottom-10 left-7 top-7 w-0.5 bg-[linear-gradient(180deg,#38BDF8,#38BDF8_60%,#2F3D4C)] md:hidden" />
          {steps.map((step, i) => <li key={step.title} className="relative flex gap-4 md:flex-col md:items-center md:text-center">
            <span className="relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 border-[#38BDF8] bg-[#121A24] text-xl font-black text-[#7DD3FC] shadow-[0_0_0_4px_rgba(56,189,248,0.12)]">{i + 1}</span>
            <div><h3 className="text-lg font-extrabold md:mt-4">{step.title}</h3><p className={`mt-1 text-sm leading-6 ${dark.soft}`}>{step.text}</p></div>
          </li>)}
        </ol>
      </section>

      {divider}

      <section className="mx-auto max-w-6xl px-4 min-[1600px]:max-w-[84rem] pb-16 pt-10">
        <div className="relative overflow-hidden rounded-3xl border border-[#2F3D4C] bg-[linear-gradient(120deg,#0E3A5C_0%,#202B38_60%)] p-8 md:flex md:items-center md:justify-between md:gap-12 md:p-12">
          <div aria-hidden className={`pointer-events-none absolute inset-0 ${styles.stripes}`} />
          <div className="relative"><p className="text-[clamp(1.75rem,3.4vw,2.5rem)] font-extrabold leading-tight">¿Tu equipo está listo para el desafío?</p><p className={`mt-3 text-base ${dark.soft}`}>Entrá con la cuenta que te dio tu docente o tu institución, y empezá a jugar.</p></div>
          <Link href={enter} className={`${button} relative mt-8 min-h-14 shrink-0 px-8 text-lg md:mt-0`}>Ingresar <ArrowRight aria-hidden className="h-5 w-5" /></Link>
        </div>
      </section>
    </main>
  </div>;
}
