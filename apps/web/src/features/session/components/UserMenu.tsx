"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { chooseInstitution, signOut } from "../application/session-actions";
import type { SessionArea } from "../domain/session";
import { dark } from "@/components/shared/dark-theme";

type Institution = { id: string; name: string };

// #72 / D-32: user menu. Only the essentials for now: active institution (and changing it when the person belongs
// to more than one), "Ir a" with every area the person can use (current one marked; decided on the server) and
// "Cerrar sesión". Mi perfil and Configuración come later.
export function UserMenu({ area, name, role, active, institutions, areas }: { area: SessionArea; name: string; role: string; active: Institution | null; institutions: Institution[]; areas: { area: SessionArea; label: string; href: string }[] }) {
  const menu = useRef<HTMLDetailsElement>(null);
  // Closes when clicking outside or pressing Escape.
  useEffect(() => {
    const close = (event: Event) => {
      const details = menu.current;
      if (!details?.open) return;
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !details.contains(event.target as Node)) details.open = false;
    };
    document.addEventListener("click", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", close); };
  }, []);
  // #165: dark neutral theme (panel #202B38, border #2F3D4C, light options with a soft hover; "Cerrar sesión" apart).
  // #132: on the phone the button is one line: the name cut with "…" and the role inside the menu.
  const item = `block rounded-lg px-2 py-1.5 text-[#E6EDF3] hover:bg-[#263344] ${dark.focus}`;
  return <details ref={menu} className="relative text-sm text-[#E6EDF3]">
    <summary className={`flex cursor-pointer list-none items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#2F3D4C] px-3 py-1.5 hover:bg-[#263344] ${dark.focus}`}>
      <span className="max-w-[9.5rem] truncate font-semibold sm:max-w-[16rem]">{name}</span>
      <span className="hidden text-[#9FB0C2] sm:inline">· {role}</span>
      <span aria-hidden className="text-[#9FB0C2]">▾</span>
    </summary>
    <div className="absolute right-0 z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] space-y-3 rounded-2xl border border-[#2F3D4C] bg-[#202B38] p-4 shadow-2xl shadow-black/40">
      <div className="sm:hidden">
        <p className="font-semibold">{name}</p>
        <p className="text-xs text-[#9FB0C2]">{role}</p>
      </div>
      <div>
        <p className="text-xs uppercase tracking-wider text-[#9FB0C2]">Institución activa</p>
        <p className="font-semibold">{active?.name ?? "Sin institución"}</p>
      </div>
      {institutions.length > 1 && <form action={chooseInstitution} className="space-y-2">
        <input type="hidden" name="area" value={area} />
        <label className="block text-xs uppercase tracking-wider text-[#9FB0C2]">Cambiar de institución
          <select name="institutionId" defaultValue={active?.id} className="mt-1 w-full rounded-lg border border-[#2F3D4C] bg-[#121A24] p-2 text-sm normal-case tracking-normal text-[#E6EDF3]">
            {institutions.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        </label>
        <button className={`rounded-lg px-3 py-1.5 font-semibold ${dark.secondary} ${dark.focus}`}>Cambiar</button>
      </form>}
      <nav aria-label="Ir a">
        <p className="text-xs uppercase tracking-wider text-[#9FB0C2]">Ir a</p>
        <ul className="mt-1 space-y-0.5">{areas.map(entry => <li key={entry.area}>
          {entry.area === area
            ? <span aria-current="page" className="flex items-center justify-between rounded-lg bg-[#263344] px-2 py-1.5 font-semibold">{entry.label}<span className="text-xs font-normal text-[#9FB0C2]">Estás acá</span></span>
            : <Link href={entry.href} className={item}>{entry.label}</Link>}
        </li>)}</ul>
      </nav>
      <form action={signOut} className="border-t border-[#2F3D4C] pt-3"><button className={`w-full rounded-lg px-2 py-1.5 text-left text-[#F4A3A3] hover:bg-rose-500/10 ${dark.focus}`}>Cerrar sesión</button></form>
    </div>
  </details>;
}
