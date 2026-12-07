"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { dark } from "@/components/shared/dark-theme";
import { RowMenu } from "@/components/shared/RowMenu";
import { institutionAction } from "../application/institution-actions";

type Member = { id: string; name: string; role: "admin" | "teacher" | "member"; status: "active" | "revoked"; revision: number };
const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const tag = "rounded-full px-2.5 py-0.5 text-xs font-bold";

// #184: the members of the institution as compact rows (docs/DISENO.md, 8): the name, the role as a tag, "Crea empresas"
// and "Revocada" only when they apply, and "⋯" with "Habilitar/Quitar creación de empresas" and "Revocar membresía"
// (with confirmation). A search by name on top. Same server action as before (institutionAction): the server and the
// database check the permissions and the revision. The administrators have no menu, as before.
export function MemberList({ institutionId, members }: { institutionId: string; members: Member[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const q = fold(query.trim());
  const shown = members.filter(m => !q || fold(m.name).includes(q));
  const run = (member: Member, operation: "teacher" | "member" | "revoke") => start(async () => {
    const form = new FormData();
    form.set("institutionId", institutionId); form.set("memberId", member.id); form.set("revision", String(member.revision)); form.set("operation", operation);
    const result = await institutionAction({ message: "" }, form);
    const ok = result.ok === true;
    setNotice({ text: ok ? (operation === "revoke" ? `Se revocó la membresía de ${member.name}.` : operation === "teacher" ? `${member.name} ya puede crear empresas.` : `${member.name} ya no puede crear empresas.`) : result.message, error: !ok });
    router.refresh();
  });
  return <div>
    <label className="block max-w-md text-sm font-semibold text-[#C2CDD8]">Buscar miembro
      <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Nombre" autoComplete="off"
        className="mt-1.5 block min-h-11 w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] px-4 font-normal text-[#E6EDF3] outline-none placeholder:text-[#5B6B7D] focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25" />
    </label>
    {notice && <p role="status" className={`mt-3 rounded-xl border px-4 py-2.5 text-sm ${notice.error ? "border-rose-400/30 bg-rose-500/10 text-rose-200" : "border-[#1F6B49] bg-[#153328] text-[#B7F0D0]"}`}>{notice.text}</p>}
    <p className={`mt-3 text-xs ${dark.muted}`}>{q ? `${shown.length} de ${members.length} miembros` : `${members.length} ${members.length === 1 ? "miembro" : "miembros"}`}</p>
    <ul className="mt-2 space-y-2">{shown.map(m => {
      const active = m.status === "active";
      const items = m.role !== "admin" && active ? [
        m.role === "teacher"
          ? { label: "Quitar creación de empresas", hint: "No modifica los roles de campañas existentes.", onSelect: () => run(m, "member") }
          : { label: "Habilitar creación de empresas", hint: "No modifica los roles de campañas existentes.", onSelect: () => { if (window.confirm(`¿Habilitar a ${m.name} para crear empresas?`)) run(m, "teacher"); } },
        { label: "Revocar membresía", danger: true, onSelect: () => { if (window.confirm(`¿Revocar la membresía de ${m.name}?`)) run(m, "revoke"); } },
      ] : [];
      return <li key={`${m.id}-${m.revision}`} className={`flex items-center gap-2 rounded-2xl border border-[#2F3D4C] p-3 pl-4 ${active ? "bg-[#202B38]" : "bg-[#1A2430]"}`}>
        <div className="min-w-0 flex-1">
          <p className={`font-bold [overflow-wrap:anywhere] ${active ? "" : dark.muted}`}>{m.name}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <span className={`${tag} ${m.role === "admin" ? "bg-[#38BDF8]/10 text-[#7DD3FC]" : "bg-[#2A3441] text-[#C2CDD8]"}`}>{m.role === "admin" ? "Administrador" : "Miembro"}</span>
            {m.role === "teacher" && <span className={`${tag} bg-[#153328] text-[#6EE7A8]`}>Crea empresas</span>}
            {!active && <span className={`${tag} bg-[#3A1F26] text-[#F4A3A3]`}>Revocada</span>}
          </div>
        </div>
        {items.length > 0 && (pending ? <span className={`text-xs ${dark.muted}`}>Guardando…</span> : <RowMenu label={`Acciones de ${m.name}`} items={items} />)}
      </li>;
    })}</ul>
    {!shown.length && <p className={`mt-3 text-sm ${dark.muted}`}>Nadie coincide con «{query.trim()}».</p>}
  </div>;
}
