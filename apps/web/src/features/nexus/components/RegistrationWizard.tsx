"use client";
import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { nexusCreateInstitutionAction, registerInstitutionAction, type RegisterState } from "../application/nexus-actions";
import {
  argentineProvinces, companySectors, companySizes, countries, educationLevels, emptyDraft, institutionKindLabels, limits, organizationKinds,
  validateStep, type RegistrationDraft, type StepErrors,
} from "../domain/registration";

type Step = 1 | 2 | 3 | 4;
const stepTitles: Record<Step, string> = { 1: "Datos de la institución", 2: "Ubicación", 3: "Contactos y responsables", 4: "Revisar y enviar" };
// #165: tone "dark" is the participant's "Mis instituciones" (dark neutral theme); NEXUS administration keeps its look.
const looks = {
  old: { field: "mt-1 block w-full rounded bg-slate-900 p-2 text-sm text-white", current: "bg-sky-300 text-slate-950", done: "bg-emerald-500/20 text-emerald-200", todo: "bg-white/10 text-slate-400",
    back: "rounded border border-white/20 px-3 py-2", next: "rounded border border-sky-500 px-3 py-2", card: "rounded-xl border border-white/10 p-4", link: "text-sky-300 hover:underline", muted: "text-slate-400",
    ok: "rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-5 text-sm text-emerald-100" },
  dark: { field: "mt-1.5 block w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] px-3 py-2.5 text-sm text-[#E6EDF3] outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25",
    current: "bg-[#38BDF8] text-[#0B1620]", done: "bg-[#153328] text-[#6EE7A8]", todo: "bg-[#2A3441] text-[#9FB0C2]",
    back: "rounded-xl border-2 border-[#2F3D4C] px-4 py-2 font-bold text-[#E6EDF3] hover:bg-[#263344]", next: "rounded-xl bg-[#38BDF8] px-4 py-2 font-black text-[#0B1620] hover:bg-[#7DD3FC]",
    card: "rounded-2xl border border-[#2F3D4C] bg-[#202B38] p-4", link: "font-semibold text-[#7DD3FC] hover:underline", muted: "text-[#9FB0C2]",
    ok: "rounded-2xl border border-[#1F6B49] bg-[#153328] p-5 text-sm text-[#B7F0D0]" },
};
type Look = (typeof looks)["old"];
const label = (map: Record<string, string>, key: string) => map[key] ?? "";

// #6 (D-41): registering an institution in 4 steps. Everything typed lives in this component's state, so moving
// between steps never loses it. Each step is validated before moving on; the server and the database validate again.
// mode "nexus": a NEXUS admin creates it for a registered person (their e-mail), approved at once (D-43).
export function RegistrationWizard({ mode, account, tone }: { mode: "self" | "nexus"; account?: { name: string; email: string | null }; tone?: "dark" }) {
  const look: Look = tone === "dark" ? looks.dark : looks.old, field = look.field;
  const [draft, setDraft] = useState<RegistrationDraft>(emptyDraft);
  const [adminEmail, setAdminEmail] = useState("");
  const [step, setStep] = useState<Step>(1);
  const [errors, setErrors] = useState<StepErrors & { adminEmail?: string }>({});
  const [state, action, pending] = useActionState(mode === "nexus" ? nexusCreateInstitutionAction : registerInstitutionAction, { message: "" } as RegisterState);
  const set = <K extends keyof RegistrationDraft>(key: K, value: RegistrationDraft[K]) => setDraft(d => ({ ...d, [key]: value }));
  const check = (target: Step) => {
    const found: StepErrors & { adminEmail?: string } = validateStep(target, draft);
    if (target === 3 && mode === "nexus" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail.trim())) found.adminEmail = "Correo de la cuenta del admin principal: obligatorio.";
    setErrors(found);
    return Object.keys(found).length === 0;
  };
  const next = () => { if (check(step)) setStep(s => Math.min(4, s + 1) as Step); };
  const back = () => { setErrors({}); setStep(s => Math.max(1, s - 1) as Step); };

  if (state.done) return <div className={look.ok}>
    <p>{state.message}</p>
    {mode === "nexus" && state.institutionId ? <Link href={`/nexus/instituciones/${state.institutionId}`} className={`mt-2 inline-block ${look.link}`}>Ver la institución</Link>
      : <Link href="/instituciones/solicitudes" className={`mt-2 inline-block ${look.link}`}>Ver Mis solicitudes</Link>}
  </div>;

  const text = (key: keyof RegistrationDraft, title: string, max: number, options: { required?: boolean; type?: string; placeholder?: string } = {}) =>
    <Labeled title={`${title}${options.required ? "" : " (opcional)"}`} error={errors[key]}>
      <input type={options.type ?? "text"} value={String(draft[key])} maxLength={max} placeholder={options.placeholder} onChange={e => set(key, e.target.value as never)} className={field} />
    </Labeled>;
  const select = (key: keyof RegistrationDraft, title: string, options: Record<string, string>) =>
    <Labeled title={title} error={errors[key]}>
      <select value={String(draft[key])} onChange={e => set(key, e.target.value as never)} className={field}>
        <option value="">Elegí una opción</option>{Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </Labeled>;

  return <div>
    <ol className="flex flex-wrap gap-2 text-xs" aria-label="Pasos del registro">
      {([1, 2, 3, 4] as Step[]).map(n => <li key={n} aria-current={n === step ? "step" : undefined}
        className={`rounded-full px-3 py-1 font-semibold ${n === step ? look.current : n < step ? look.done : look.todo}`}>
        {n}. {stepTitles[n]}</li>)}
    </ol>
    <h2 className="mt-5 text-lg font-bold">Paso {step} de 4 · {stepTitles[step]}</h2>

    {step === 1 && <div className="mt-4 grid gap-4 sm:grid-cols-2">
      {text("legalName", "Nombre legal o razón social", limits.legalName[1], { required: true })}
      {text("displayName", "Nombre visible en NEXUS (si está vacío se usa el legal)", limits.displayName[1])}
      {select("kind", "Tipo", institutionKindLabels)}
      {draft.kind === "educational" && select("educationLevel", "Nivel", educationLevels)}
      {draft.kind === "company" && <>{select("sector", "Rubro", companySectors)}{select("companySize", "Tamaño", companySizes)}</>}
      <fieldset className="sm:col-span-2"><legend className="text-sm">Tipo de organización</legend>
        {Object.entries(organizationKinds).map(([value, kind]) => <label key={value} className="mt-2 flex gap-2 text-sm">
          <input type="radio" name="organizationKind" checked={draft.organizationKind === value} onChange={() => set("organizationKind", value)} />
          <span><strong>{kind.label}:</strong> {kind.help}</span></label>)}
        {errors.organizationKind && <p className="text-sm text-amber-300">{errors.organizationKind}</p>}
      </fieldset>
      {select("country", "País", countries)}
      {draft.country === "AR" ? text("taxId", "CUIT", 13, { placeholder: "20-12345678-6" }) : text("taxId", "Identificación fiscal", limits.taxId[1])}
      {text("website", "Sitio web", limits.website[1], { type: "url", placeholder: "https://" })}
    </div>}

    {step === 2 && <div className="mt-4 grid gap-4 sm:grid-cols-2">
      {select("country", "País", countries)}
      {draft.country === "AR"
        ? select("province", "Provincia", Object.fromEntries(argentineProvinces.map(p => [p, p])))
        : text("province", "Provincia o estado", limits.province[1], { required: true })}
      {text("locality", "Localidad", limits.locality[1], { required: true })}
      {text("postalCode", "Código postal", limits.postalCode[1], { required: true })}
      <div className="sm:col-span-2">{text("address", "Dirección", limits.address[1])}</div>
    </div>}

    {step === 3 && <div className="mt-4 space-y-6">
      <section><h3 className="font-semibold">Contacto institucional</h3><p className={`text-xs ${look.muted}`}>Correo y teléfono generales de la institución.</p>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          {text("institutionalEmail", "Correo", limits.email[1], { required: true, type: "email" })}
          {text("institutionalPhone", "Teléfono", limits.phone[1], { required: true, type: "tel" })}
        </div></section>
      <section><h3 className="font-semibold">Responsable principal</h3>
        {mode === "nexus"
          ? <><p className={`text-xs ${look.muted}`}>La persona que va a ser su admin principal. Tiene que tener una cuenta registrada en NEXUS.</p>
            <Labeled title="Correo de la cuenta del admin principal" error={errors.adminEmail}>
              <input type="email" value={adminEmail} maxLength={254} onChange={e => setAdminEmail(e.target.value)} className={field} /></Labeled></>
          : <p className={`text-xs ${look.muted}`}>Sos vos: quedás como admin principal cuando se apruebe. Nombre y correo salen de tu cuenta: <strong className="text-slate-200">{account?.name} · {account?.email}</strong></p>}
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          {text("responsiblePosition", "Cargo (ej. Director/a, Jefe/a de RRHH, Docente)", limits.position[1], { required: true })}
          {text("responsibleArea", "Área o dependencia (ej. Secretaría Académica, RRHH)", limits.area[1], { required: true })}
          {text("responsiblePhone", "Teléfono", limits.phone[1], { type: "tel" })}
        </div></section>
      <section><h3 className="font-semibold">Contacto alternativo (opcional)</h3><p className={`text-xs ${look.muted}`}>Por si el responsable no responde. Es solo un dato de contacto: no crea una cuenta ni da permisos.</p>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          {text("alternateName", "Nombre", limits.contactName[1])}
          {text("alternatePosition", "Cargo", limits.position[1])}
          {text("alternateEmail", "Correo", limits.email[1], { type: "email" })}
          {text("alternatePhone", "Teléfono", limits.phone[1], { type: "tel" })}
        </div></section>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={draft.authorized} onChange={e => set("authorized", e.target.checked)} />
        {mode === "nexus" ? "Confirmo que la institución y su responsable me pidieron registrarla en NEXUS." : "Declaro que estoy autorizado/a a registrar esta institución en NEXUS."}</label>
      {errors.authorized && <p className="text-sm text-amber-300">{errors.authorized}</p>}
    </div>}

    {step === 4 && <div className="mt-4 space-y-4 text-sm">
      <Summary look={look} title={stepTitles[1]} onEdit={() => setStep(1)} rows={[
        ["Nombre legal", draft.legalName], ["Nombre visible", draft.displayName || draft.legalName], ["Tipo", label(institutionKindLabels, draft.kind)],
        ...(draft.kind === "educational" ? [["Nivel", label(educationLevels, draft.educationLevel)]] : []),
        ...(draft.kind === "company" ? [["Rubro", label(companySectors, draft.sector)], ["Tamaño", label(companySizes, draft.companySize)]] : []),
        ["Organización", organizationKinds[draft.organizationKind as keyof typeof organizationKinds]?.label ?? ""], [draft.country === "AR" ? "CUIT" : "Identificación fiscal", draft.taxId], ["Sitio web", draft.website],
      ]} />
      <Summary look={look} title={stepTitles[2]} onEdit={() => setStep(2)} rows={[["País", label(countries, draft.country)], ["Provincia", draft.province], ["Localidad", draft.locality], ["Código postal", draft.postalCode], ["Dirección", draft.address]]} />
      <Summary look={look} title={stepTitles[3]} onEdit={() => setStep(3)} rows={[
        ["Contacto institucional", [draft.institutionalEmail, draft.institutionalPhone].join(" · ")],
        ["Responsable principal", [mode === "nexus" ? adminEmail : `${account?.name ?? ""} (${account?.email ?? ""})`, draft.responsiblePosition, draft.responsibleArea, draft.responsiblePhone].filter(Boolean).join(" · ")],
        ["Contacto alternativo", [draft.alternateName, draft.alternatePosition, draft.alternateEmail, draft.alternatePhone].filter(Boolean).join(" · ")],
        ["Declaración", draft.authorized ? "Sí" : "No"],
      ]} />
      <form action={action} className="space-y-3">
        <input type="hidden" name="draft" value={JSON.stringify(draft)} />
        {mode === "nexus" && <input type="hidden" name="adminEmail" value={adminEmail} />}
        <Labeled title="Mensaje para el admin de NEXUS (opcional)" error={errors.message}>
          <textarea value={draft.message} maxLength={limits.message[1]} rows={3} onChange={e => set("message", e.target.value)} className={field} /></Labeled>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={back} className={look.back}>Atrás</button>
          <button disabled={pending} className={`${look.next} disabled:opacity-50`} onClick={e => { if (!check(4)) e.preventDefault(); }}>
            {mode === "nexus" ? "Crear institución" : "Enviar solicitud"}</button>
        </div>
        <p role="status" className="text-slate-300">{state.message}</p>
      </form>
    </div>}

    {step < 4 && <div className="mt-6 flex gap-3">
      {step > 1 && <button type="button" onClick={back} className={`${look.back} text-sm`}>Atrás</button>}
      <button type="button" onClick={next} className={`${look.next} text-sm`}>Siguiente</button>
    </div>}
  </div>;
}

function Labeled({ title, error, children }: { title: string; error?: string; children: ReactNode }) {
  return <label className="block text-sm">{title}{children}{error && <span className="mt-1 block text-amber-300">{error}</span>}</label>;
}

function Summary({ title, rows, onEdit, look }: { title: string; rows: string[][]; onEdit: () => void; look: Look }) {
  return <section className={look.card}>
    <div className="flex items-center justify-between"><h3 className="font-semibold">{title}</h3><button type="button" onClick={onEdit} className={look.link}>Editar</button></div>
    <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[180px_1fr]">{rows.filter(([, value]) => value).map(([name, value]) => <div key={name} className="contents">
      <dt className={look.muted}>{name}</dt><dd className="break-words">{value}</dd></div>)}</dl>
  </section>;
}
