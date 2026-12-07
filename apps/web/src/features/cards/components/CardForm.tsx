"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, useTransition, type FormEvent } from "react";
import { addResponsibilityAction, cardAction } from "../application/card-actions";
import { gameCardFields, responsibilityKey, selectedResponsibilities, type CardScope, type CardView } from "../domain/card";
import { CardStructureEditor, type StructureSection } from "./CardStructureEditor";
import { effectiveModifiers, type CardStructure, type ModifierDefinition } from "../domain/card-structure";
import { cardPresets } from "../domain/card-presets";
import { archetypeInfo, archetypeLabels, archetypes, isArchetype, type Archetype } from "../domain/archetype";

const labels = { name: "Nombre del rol", department: "Departamento", description: "Descripción", responsibilities: "Responsabilidades", publicInformation: "Información pública", visualIdentity: "Identificación visual (texto o emoji)", individualObjective: "Objetivo individual o del departamento", privateInformation: "Información privada · Solo Master y Co-Master", secretObjective: "Objetivo secreto · Solo Master y Co-Master" };
type Section = "identidad" | "responsabilidades" | StructureSection | "objetivos";
// #78: the card in its own screen, one section at a time (side menu). Every section stays mounted (only hidden), so
// changing section never loses what was typed and the whole card is saved at once, as before.
// #155 (D-55): live = the game is active or paused: no templates; department, visual identity and archetype stay as
// they are; abilities keep their number, order, type and scope. Everything else can be corrected (the database checks it).
export function CardForm({ scope, card, catalogue, modifierCatalogue, doneHref, live = false }: { scope: CardScope; card?: CardView; catalogue: { label: string }[]; modifierCatalogue: ModifierDefinition[]; doneHref: string; live?: boolean }) {
  const [state, action, pending] = useActionState(cardAction, {});
  const router = useRouter();
  const [section, setSection] = useState<Section>("identidad");
  // #106 / D-46: existing cards come with their archetype already resolved (deduced if it was never set).
  const [archetype, setArchetype] = useState<Archetype>(card?.archetype ?? "ninguno");
  // After saving, back to the list of cards (it shows the saved card).
  useEffect(() => { if (state.success) router.push(doneHref); }, [state, router, doneHref]);
  const [fields, setFields] = useState(() => Object.fromEntries(gameCardFields.map(key => [key, card?.[key] ?? ""])));
  const [structure,setStructure] = useState<CardStructure>(() => ({ configuredModifiers: card ? effectiveModifiers(card) : [], abilities: card?.abilities ?? [], weaknesses: card?.weaknesses ?? [], restrictions: card?.restrictions ?? [] }));
  const [selected, setSelected] = useState(() => card ? selectedResponsibilities(card) : []);
  const [added, setAdded] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [catalogueError, setCatalogueError] = useState("");
  const [adding, startAdding] = useTransition();
  const choices = [...new Map([...catalogue.map(c => c.label), ...cardPresets.flatMap(p => p.responsibilities), ...(card ? selectedResponsibilities(card) : []), ...added, ...selected].map(label => [responsibilityKey(label), label])).values()];
  const checked = new Set(selected.map(responsibilityKey));
  const sections: { key: Section; label: string; count?: number }[] = [
    { key: "identidad", label: "Identidad e información" },
    { key: "responsabilidades", label: "Responsabilidades", count: selected.length },
    { key: "modificadores", label: "Modificadores", count: structure.configuredModifiers.length },
    { key: "habilidades", label: "Habilidades", count: structure.abilities.length },
    { key: "debilidades", label: "Debilidades", count: structure.weaknesses.length },
    { key: "restricciones", label: "Restricciones", count: structure.restrictions.length },
    { key: "objetivos", label: "Objetivos" },
  ];
  // A required field in a hidden section: open that section and show the browser's message there.
  function showInvalid(event: FormEvent<HTMLFormElement>) {
    const field = event.target as HTMLInputElement, panel = field.closest<HTMLElement>("[data-section]");
    if (!panel || !panel.hidden) return;
    event.preventDefault();
    setSection(panel.dataset.section as Section);
    requestAnimationFrame(() => field.reportValidity());
  }
  function applyPreset(id: string) {
    const preset = cardPresets.find(p => p.id === id);
    if (!preset) return;
    setFields(old => ({ ...old, ...preset.fields }));
    // NEXUS templates are named after their archetype (buho, zorro, castor, toro, ardilla).
    setArchetype(isArchetype(preset.id) ? preset.id : "ninguno");
    setStructure({ configuredModifiers: preset.configuredModifiers.map(m=>({...m})), abilities: preset.abilities.map(a=>({...a})), weaknesses: preset.weaknesses.map(w=>({...w})), restrictions: preset.restrictions.map(r=>({...r})) });
    setSelected([...preset.responsibilities]);
  }
  function addCustom() {
    setCatalogueError("");
    startAdding(async () => {
      try {
        const result = await addResponsibilityAction(scope, custom);
        if (!result.label) { setCatalogueError(result.error ?? "No se pudo guardar."); return; }
        const label = result.label;
        setAdded(old => [...old, label]);
        setSelected(old => old.some(v => responsibilityKey(v) === responsibilityKey(label)) ? old : [...old, label]);
        setCustom("");
      } catch { setCatalogueError("No se pudo guardar. Intentá nuevamente."); }
    });
  }
  return <form action={action} onInvalidCapture={showInvalid} className="space-y-5">
    <input type="hidden" name="kind" value={scope.kind} /><input type="hidden" name="scopeId" value={scope.id} /><input type="hidden" name="operation" value="save" />
    <input type="hidden" name="cardId" value={card?.id ?? ""} /><input type="hidden" name="revision" value={card?.revision ?? 0} />
    {live && <p role="note" className="rounded-xl border border-[#7A4A16] bg-[#3A2A17]/50 p-4 text-sm text-[#FDBA74]"><b>La partida está en juego.</b> Podés corregir los textos, las responsabilidades, los modificadores, las debilidades, las restricciones y los objetivos (también el secreto). El departamento, la identidad visual y el arquetipo no cambian. Cada cambio queda en Registros, y el equipo ve la ficha nueva al recargarla.</p>}
    {!live && <><label className="block text-sm">Ficha prediseñada<select defaultValue="" onChange={e => applyPreset(e.target.value)} className="mt-1 block w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] p-3"><option value="">Elegir una plantilla…</option>{cardPresets.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
    <p className="text-xs text-[#9FB0C2]">Elegir una plantilla completa todas las secciones: identidad, responsabilidades, modificadores, habilidades, debilidad, restricción y objetivos (el secreto queda como Solo Master y Co-Master). Podés editarlos antes de guardar.</p></>}
    <div className="grid gap-6 md:grid-cols-[14rem_1fr]">
    <nav aria-label="Secciones de la ficha" className="overflow-x-auto md:overflow-visible">
      <ul className="flex min-w-max gap-2 border-b border-[#2F3D4C] pb-2 md:min-w-0 md:flex-col md:border-b-0 md:border-r md:pb-0 md:pr-4">
        {sections.map(s => <li key={s.key}><button type="button" onClick={() => setSection(s.key)} aria-current={section === s.key ? "step" : undefined}
          className={`flex w-full items-center justify-between gap-2 rounded-xl px-4 py-2 text-left text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-[#7DD3FC] ${section === s.key ? "bg-[#38BDF8] text-[#0B1620]" : "text-[#C2CDD8] hover:bg-[#263344] hover:text-[#E6EDF3]"}`}>
          {s.label}{s.count !== undefined && <span className={`rounded-full px-2 text-xs ${section === s.key ? "bg-[#121A24] text-[#7DD3FC]" : "bg-[#263344] text-[#E6EDF3]"}`}>{s.count}</span>}
        </button></li>)}
      </ul>
    </nav>
    <div className="min-w-0 space-y-4">
    <section hidden={section !== "identidad"} data-section="identidad" className="space-y-3 rounded-xl border border-[#2F3D4C] p-4"><h3 className="text-lg font-bold">Identidad e información</h3>
    <label className="block text-sm text-[#C2CDD8]">Arquetipo
      <select name="archetype" value={archetype} disabled={live} onChange={e => setArchetype(e.target.value as Archetype)} className="mt-1 block w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] p-3 text-[#E6EDF3] disabled:opacity-60">
        {archetypes.map(key => <option key={key} value={key}>{key === "ninguno" ? "Ninguno (se usa la identificación visual)" : `${archetypeInfo[key].emoji} ${archetypeLabels[key]}`}</option>)}
      </select>
      <span className="mt-1 block text-xs text-[#9FB0C2]">En la carta, el arquetipo pone el dibujo y el color. Sin arquetipo se usa el emoji de la identificación visual.</span>
    </label>
    {gameCardFields.filter(field => !["responsibilities", "individualObjective", "secretObjective"].includes(field)).map(field => <label key={field} className="block text-sm text-[#C2CDD8]">{labels[field]}
      <textarea name={field} value={fields[field]} onChange={e => setFields(old => ({ ...old, [field]: e.target.value }))} required={field === "name"} readOnly={live && ["department", "visualIdentity"].includes(field)} maxLength={["name", "department", "visualIdentity"].includes(field) ? 160 : 5000} rows={["name", "department", "visualIdentity"].includes(field) ? 1 : 3} className="mt-1 block w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] p-3 text-[#E6EDF3]" />
    </label>)}
    </section>
    <section hidden={section !== "responsabilidades"} data-section="responsabilidades" className="rounded-xl border border-[#2F3D4C] p-4"><h3 className="text-lg font-bold">Responsabilidades ({selected.length})</h3>
    <fieldset className="mt-3"><legend className="sr-only">Responsabilidades</legend>
      <div className="max-h-64 space-y-2 overflow-y-auto">{choices.map(label => <label key={responsibilityKey(label)} className="flex items-start gap-2 text-sm"><input type="checkbox" name="responsibility" value={label} checked={checked.has(responsibilityKey(label))} onChange={e => setSelected(old => e.target.checked ? [...old, label] : old.filter(v => responsibilityKey(v) !== responsibilityKey(label)))} /><span className="whitespace-pre-wrap break-words">{label}</span></label>)}</div>
      <label className="mt-4 block text-sm">Responsabilidad personalizada<textarea value={custom} onChange={e => setCustom(e.target.value)} maxLength={5000} rows={2} className="mt-1 w-full rounded-xl bg-[#121A24] p-2" /></label>
      <button type="button" disabled={adding || !custom.trim()} onClick={addCustom} className="mt-2 rounded-xl border border-[#38BDF8] px-3 py-2 text-sm disabled:opacity-50">{adding ? "Guardando…" : "Agregar responsabilidad personalizada"}</button>
      <p className="mt-2 text-xs text-[#9FB0C2]">Se guarda en tu catálogo y queda seleccionada. Guardá la ficha para confirmar su selección. Quitar una selección no elimina la responsabilidad del catálogo.</p>
      {catalogueError && <p role="alert" className="text-red-300">{catalogueError}</p>}
    </fieldset>
    </section>
    <CardStructureEditor scope={scope} value={structure} onChange={setStructure} catalogue={modifierCatalogue} section={section} live={live} original={card?.abilities ?? []} />
    <section hidden={section !== "objetivos"} data-section="objetivos" className="rounded-xl border border-[#2F3D4C] p-4"><h3 className="text-lg font-bold">Objetivos del personaje</h3>
      {([['individualObjective','Objetivo público'],['secretObjective','Objetivo secreto · Solo Master y Co-Master']] as const).map(([key,label])=><label key={key} className="mt-3 block text-sm">{label}<textarea name={key} rows={3} maxLength={5000} value={fields[key]} onChange={e=>setFields(old=>({...old,[key]:e.target.value}))} className="mt-1 block w-full rounded-xl bg-[#121A24] p-3"/></label>)}
      <p className="mt-2 text-xs text-[#9FB0C2]">Son objetivos del rol, independientes de las metas generales de la partida.</p>
    </section>
    </div>
    </div>
    {scope.kind === "campaign" && <p className="text-sm text-[#9FB0C2]">Los cambios se usarán al copiar esta base. No modifican fichas que ya pertenecen a una partida.</p>}
    {state.error && <p role="alert" className="text-red-300">{state.error}</p>}{state.success && <p role="status" className="text-emerald-300">{state.success}</p>}
    <div className="flex flex-wrap items-center gap-3">
      <button disabled={pending || adding} className="rounded-xl bg-[#38BDF8] px-4 py-2 font-bold text-[#0B1620] disabled:opacity-50">{pending ? "Guardando…" : card ? "Guardar ficha" : "Crear ficha base"}</button>
      <Link href={doneHref} className="rounded-xl border border-[#2F3D4C] px-4 py-2 text-sm font-semibold text-[#E6EDF3] hover:bg-[#263344]">Cancelar</Link>
    </div>
  </form>;
}
