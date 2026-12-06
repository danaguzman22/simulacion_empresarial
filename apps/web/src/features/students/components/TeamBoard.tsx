"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { dark } from "@/components/shared/dark-theme";
import { FloatingPanel } from "@/components/shared/FloatingPanel";
import { RowMenu } from "@/components/shared/RowMenu";
import { archetypeInfo, type Archetype } from "@/features/cards/domain/archetype";
import { saveAssignment } from "../application/assignment-actions";
import { departmentTitle, initials, matchCandidates, teamSummary } from "../domain/teams";
import type { Candidate } from "../domain/teams";

type Department = { id: string; name: string; department: string; archetype: Archetype };
type Member = { id: string; cardId: string; name: string; revision: number };
type Props = { gameId: string; departments: Department[]; members: Member[]; candidates: Candidate[]; canManage: boolean; canAssign: boolean };

const field = "mt-1.5 block min-h-11 w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] px-3 font-normal text-[#E6EDF3] outline-none placeholder:text-[#5B6B7D] focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25";
const label = "block text-sm font-semibold text-[#C2CDD8]";
const colorOf = (d: Department) => d.archetype === "ninguno" ? "#9FB0C2" : archetypeInfo[d.archetype].color;

// #174: Equipos. A summary on top, one compact row per department (its name once, archetype and color dot, how many
// members, their initials) that unfolds its members; "⋯" with "Agregar integrante" (the department already chosen) and,
// per member, "Mover a otro departamento" and "Quitar del equipo". "+ Agregar integrantes" assigns several at once.
// Everything goes through the same server action as before (saveAssignment): the server and the database check it.
export function TeamBoard({ gameId, departments, members, candidates, canManage, canAssign }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const send = (fields: Record<string, string>) => {
    const form = new FormData(); form.set("gameId", gameId); form.set("assignmentId", ""); form.set("revision", "0");
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return saveAssignment({ message: "" }, form);
  };
  const run = (work: () => Promise<{ text: string; error: boolean }>) => start(async () => { const result = await work(); setNotice(result); router.refresh(); });
  const toggle = (id: string) => setOpen(old => { const next = new Set(old); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  return <section className="mt-6 rounded-3xl border border-[#2F3D4C] bg-[#202B38]/40 p-4 sm:p-6" aria-label="Equipos">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-2xl font-black">Integrantes por departamento</h2>
        <p className={`mt-1 text-sm ${dark.muted}`}>{teamSummary(departments, members)}</p>
      </div>
      {canManage && canAssign && departments.length > 0 && <FloatingPanel label="Agregar integrantes" width="sm:w-[30rem]">
        <BulkAdd departments={departments} candidates={candidates} pending={pending} onAdd={(cardId, ids) => run(async () => {
          let done = 0; const errors: string[] = [];
          for (const id of ids) { const result = await send({ operation: "add", cardId, profileId: id }); if (result.ok) done++; else errors.push(`${candidates.find(c => c.id === id)?.name ?? "Integrante"}: ${result.message}`); }
          return { text: [done ? `${done === 1 ? "Se agregó 1 integrante" : `Se agregaron ${done} integrantes`}.` : "", ...errors].filter(Boolean).join(" "), error: errors.length > 0 };
        })} />
      </FloatingPanel>}
    </div>
    {notice && <p role="status" className={`mt-3 rounded-xl border px-4 py-2.5 text-sm ${notice.error ? "border-rose-400/30 bg-rose-500/10 text-rose-200" : "border-[#1F6B49] bg-[#153328] text-[#B7F0D0]"}`}>{notice.text}</p>}
    {adding && <FloatingPanel label="Agregar integrante" trigger={false} open onOpenChange={value => { if (!value) setAdding(null); }} width="sm:w-[28rem]">
      <SingleAdd key={adding} departments={departments} candidates={candidates} cardId={adding} pending={pending} onAdd={(cardId, who) => run(async () => {
        const result = await send({ operation: "add", cardId, ...who });
        if (result.ok) setAdding(null);
        return { text: result.message, error: !result.ok };
      })} />
    </FloatingPanel>}
    {!departments.length && <p className={`mt-4 ${dark.muted}`}>Agregá fichas a la partida para asignar integrantes.</p>}
    <ul className="mt-4 space-y-2">{departments.map(d => {
      const team = members.filter(m => m.cardId === d.id), { title, other } = departmentTitle(d), expanded = open.has(d.id);
      return <li key={d.id} className="rounded-2xl border border-[#2F3D4C] bg-[#202B38]">
        <div className="flex items-center gap-2 p-2 pl-3 sm:gap-3 sm:pl-4">
          <button type="button" onClick={() => toggle(d.id)} aria-expanded={expanded} className={`flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg text-left ${dark.focus}`}>
            <span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: colorOf(d) }} />
            <span className="min-w-0">
              <span className="block truncate font-bold">{title}{(d.archetype !== "ninguno" || other) && <span className={`ml-2 text-xs font-semibold ${dark.muted}`}>{[d.archetype !== "ninguno" ? archetypeInfo[d.archetype].label : null, other].filter(Boolean).join(" · ")}</span>}</span>
              <span className={`block text-xs ${team.length ? dark.muted : "font-semibold text-[#FDBA74]"}`}>{team.length ? `${team.length} ${team.length === 1 ? "integrante" : "integrantes"}` : "Sin integrantes"}</span>
            </span>
          </button>
          {!expanded && team.length > 0 && <span aria-hidden className="hidden -space-x-2 sm:flex">{team.slice(0, 4).map(m => <span key={m.id} className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#202B38] bg-[#2A3441] text-xs font-bold text-[#E6EDF3]">{initials(m.name)}</span>)}{team.length > 4 && <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#202B38] bg-[#263344] text-xs font-bold text-[#9FB0C2]">+{team.length - 4}</span>}</span>}
          {team.length > 0 && <button type="button" onClick={() => toggle(d.id)} aria-expanded={expanded} className={`hidden min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-[#7DD3FC] hover:bg-[#263344] sm:flex ${dark.focus}`}>
            {expanded ? "Ocultar" : "Ver integrantes"}<ChevronDown aria-hidden className={`h-4 w-4 transition-transform motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`} /></button>}
          {canManage && canAssign && <RowMenu label={`Acciones de ${title}`} items={[{ label: "Agregar integrante", onSelect: () => setAdding(d.id) }]} />}
        </div>
        {expanded && <div className="border-t border-[#2F3D4C] px-3 py-2 sm:px-4">
          {!team.length && <p className={`py-2 text-sm ${dark.muted}`}>Todavía no tiene integrantes.</p>}
          <ul className="divide-y divide-[#2F3D4C]">{team.map(m => <MemberRow key={`${m.id}-${m.revision}`} member={m} departments={departments} canManage={canManage} canMove={canAssign} pending={pending}
            onMove={cardId => run(async () => { const r = await send({ operation: "move", assignmentId: m.id, revision: String(m.revision), cardId }); return { text: r.message, error: !r.ok }; })}
            onRemove={() => run(async () => { const r = await send({ operation: "remove", assignmentId: m.id, revision: String(m.revision), cardId: m.cardId }); return { text: r.message, error: !r.ok }; })} />)}</ul>
        </div>}
      </li>;
    })}</ul>
  </section>;
}

function MemberRow({ member, departments, canManage, canMove, pending, onMove, onRemove }: { member: Member; departments: Department[]; canManage: boolean; canMove: boolean; pending: boolean; onMove: (cardId: string) => void; onRemove: () => void }) {
  const [moving, setMoving] = useState(false);
  const [target, setTarget] = useState(departments.find(d => d.id !== member.cardId)?.id ?? "");
  const items = [
    ...(canMove && departments.length > 1 ? [{ label: "Mover a otro departamento", onSelect: () => setMoving(true) }] : []),
    { label: "Quitar del equipo", danger: true, onSelect: () => { if (window.confirm(`¿Quitar a ${member.name} de esta partida?`)) onRemove(); } },
  ];
  return <li className="py-2">
    <div className="flex items-center gap-3">
      <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#2A3441] text-xs font-bold">{initials(member.name)}</span>
      <p className="min-w-0 flex-1 truncate font-semibold">{member.name}</p>
      {canManage && <RowMenu label={`Acciones de ${member.name}`} items={items} />}
    </div>
    {moving && <div className="mt-2 flex flex-wrap items-end gap-2 pl-12">
      <label className={`${label} min-w-0 flex-1`}>Mover a<select value={target} onChange={e => setTarget(e.target.value)} className={field}>
        {departments.filter(d => d.id !== member.cardId).map(d => <option key={d.id} value={d.id}>{departmentTitle(d).title}</option>)}
      </select></label>
      <button type="button" disabled={pending || !target} onClick={() => { onMove(target); setMoving(false); }} className={`min-h-11 rounded-xl px-4 text-sm font-black disabled:opacity-50 ${dark.primary} ${dark.focus}`}>Mover</button>
      <button type="button" onClick={() => setMoving(false)} className={`min-h-11 rounded-xl px-3 text-sm font-semibold text-[#C2CDD8] hover:bg-[#263344] ${dark.focus}`}>Cancelar</button>
    </div>}
  </li>;
}

function SingleAdd({ departments, candidates, cardId, pending, onAdd }: { departments: Department[]; candidates: Candidate[]; cardId: string; pending: boolean; onAdd: (cardId: string, who: { profileId: string } | { email: string }) => void }) {
  const [department, setDepartment] = useState(cardId);
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<Candidate | null>(null);
  const [typing, setTyping] = useState(candidates.length === 0);
  const [email, setEmail] = useState("");
  const matches = matchCandidates(candidates, query);
  return <div className="space-y-4">
    <label className={label}>Departamento<select value={department} onChange={e => setDepartment(e.target.value)} className={field}>
      {departments.map(d => <option key={d.id} value={d.id}>{departmentTitle(d).title}</option>)}
    </select></label>
    {typing ? <label className={label}>Correo registrado<input type="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={254} placeholder="nombre@ejemplo.com" className={field} /></label>
      : chosen ? <div className={label}>Integrante<div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-[#2F3D4C] bg-[#121A24] px-3 py-2 font-normal">
          <span className="min-w-0"><b className="block truncate text-[#E6EDF3]">{chosen.name}</b><span className="block truncate text-xs text-[#9FB0C2]">{chosen.email}</span></span>
          <button type="button" onClick={() => setChosen(null)} className="text-xs font-semibold text-[#7DD3FC] hover:underline">Cambiar</button></div></div>
      : <div><label className={label}>Integrante<input value={query} onChange={e => setQuery(e.target.value)} autoComplete="off" placeholder="Buscar por nombre o correo" className={field} /></label>
          {query.trim() && <ul role="listbox" aria-label="Miembros de la institución" className="mt-1 max-h-56 overflow-y-auto rounded-xl border border-[#2F3D4C] bg-[#121A24]">
            {matches.map(c => <li key={c.id} role="option" aria-selected="false"><button type="button" onClick={() => { setChosen(c); setQuery(""); }} className="block w-full px-3 py-2 text-left text-sm hover:bg-[#263344]">
              <b>{c.name}</b> <span className="text-[#9FB0C2]">{c.email}</span></button></li>)}
            {!matches.length && <li className="px-3 py-2 text-sm text-[#9FB0C2]">Nadie coincide con «{query.trim()}».</li>}
          </ul>}</div>}
    {(!typing || candidates.length > 0) && <button type="button" onClick={() => { setTyping(!typing); setChosen(null); }} className="text-sm font-semibold text-[#7DD3FC] hover:underline">{typing ? "Elegir de la lista" : "¿No aparece? Escribir el correo"}</button>}
    <button type="button" disabled={pending || (typing ? !email.trim() : !chosen)} onClick={() => onAdd(department, typing ? { email: email.trim() } : { profileId: chosen!.id })}
      className={`block min-h-11 w-full rounded-xl px-4 text-sm font-black disabled:opacity-50 ${dark.primary} ${dark.focus}`}>{pending ? "Agregando…" : "Agregar integrante"}</button>
  </div>;
}

function BulkAdd({ departments, candidates, pending, onAdd }: { departments: Department[]; candidates: Candidate[]; pending: boolean; onAdd: (cardId: string, ids: string[]) => void }) {
  const [department, setDepartment] = useState(departments[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  if (!candidates.length) return <p className={`text-sm ${dark.muted}`}>No hay miembros de la institución disponibles para esta partida. Para alguien que no aparece, usá «Agregar integrante» en el ⋯ de un departamento y escribí su correo.</p>;
  const list = matchCandidates(candidates, query, true, 200);
  return <div className="space-y-4">
    <label className={label}>Departamento<select value={department} onChange={e => setDepartment(e.target.value)} className={field}>
      {departments.map(d => <option key={d.id} value={d.id}>{departmentTitle(d).title}</option>)}
    </select></label>
    <label className={label}>Miembros disponibles<input value={query} onChange={e => setQuery(e.target.value)} autoComplete="off" placeholder="Filtrar por nombre o correo" className={field} /></label>
    <ul className="max-h-64 space-y-0.5 overflow-y-auto rounded-xl border border-[#2F3D4C] bg-[#121A24] p-1">{list.map(c => <li key={c.id}>
      <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-[#263344]">
        <input type="checkbox" checked={chosen.has(c.id)} onChange={e => setChosen(old => { const next = new Set(old); if (e.target.checked) next.add(c.id); else next.delete(c.id); return next; })} className="h-4 w-4 accent-[#38BDF8]" />
        <span className="min-w-0"><b className="block truncate">{c.name}</b><span className="block truncate text-xs text-[#9FB0C2]">{c.email}</span></span>
      </label></li>)}
      {!list.length && <li className="px-2 py-2 text-sm text-[#9FB0C2]">Nadie coincide con «{query.trim()}».</li>}
    </ul>
    <button type="button" disabled={pending || !chosen.size || !department} onClick={() => { onAdd(department, [...chosen]); setChosen(new Set()); }}
      className={`block min-h-11 w-full rounded-xl px-4 text-sm font-black disabled:opacity-50 ${dark.primary} ${dark.focus}`}>{pending ? "Agregando…" : chosen.size ? `Agregar ${chosen.size} ${chosen.size === 1 ? "integrante" : "integrantes"}` : "Elegí al menos un integrante"}</button>
  </div>;
}
