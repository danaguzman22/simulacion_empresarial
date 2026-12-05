"use client";
import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { dark } from "@/components/shared/dark-theme";
import { homeSections, nextHeaderScroll, type HeaderScroll } from "../domain/home";

// #161: the home page header (without a session). Logo on the left, the section menu in the middle (a "≡" button with
// a panel on the phone), the "Versión piloto" tag on the right. Fixed at the top: it hides while scrolling down and
// comes back when scrolling up (nextHeaderScroll), never while the phone menu is open or the keyboard is inside it.
// The links are real anchors (#que-es…), so they also work before the JavaScript loads.
export function HomeHeader({ logo, invitation }: { logo: ReactNode; invitation: boolean }) {
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const scroll = useRef<HeaderScroll>({ hidden: false, anchor: 0 });
  const locked = open || focused;

  useEffect(() => {
    const update = () => {
      scroll.current = nextHeaderScroll(scroll.current, window.scrollY, locked);
      setHidden(scroll.current.hidden);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [locked]);

  // The section in the middle of the window is the current one; above the first section (the hero) there is none.
  useEffect(() => {
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting);
      setActive(homeSections.find(s => visible.get(s.id))?.id ?? null);
    }, { rootMargin: "-45% 0px -50% 0px" });
    for (const s of homeSections) { const el = document.getElementById(s.id); if (el) observer.observe(el); }
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  // Smooth scroll (instant if the system asks for less motion); the sections have a scroll margin for the header.
  const go = useCallback((event: MouseEvent<HTMLAnchorElement>, id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    setOpen(false);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", `#${id}`);
  }, []);

  const link = (id: string) => `rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${dark.focus} ${active === id ? "text-[#7DD3FC]" : "text-[#C2CDD8] hover:text-[#E6EDF3]"}`;
  const items = homeSections.map(s => <a key={s.id} href={`#${s.id}`} onClick={e => go(e, s.id)} aria-current={active === s.id ? "true" : undefined} className={link(s.id)}>{s.label}</a>);

  return <header
    onFocusCapture={() => setFocused(true)}
    onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false); }}
    className={`sticky top-0 z-40 border-b backdrop-blur ${dark.bar} transition-transform duration-300 ease-out motion-reduce:transition-none ${hidden ? "-translate-y-full" : "translate-y-0"}`}>
    <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
      {logo}
      <nav aria-label="Secciones" className="hidden flex-1 justify-center gap-1 md:flex">{items}</nav>
      <div className="ml-auto flex items-center gap-2 md:ml-0">
        {/* A tag, not a button: no border, no hover, not focusable. Below the PC width it shows only "Versión piloto". */}
        <span className="rounded-full bg-[#38BDF8]/10 px-3 py-1 text-xs font-bold text-[#7DD3FC]">Versión piloto{invitation && <span className="hidden lg:inline"> · Acceso por invitación</span>}</span>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menu-secciones" aria-label={open ? "Cerrar menú" : "Abrir menú"}
          className={`grid h-11 w-11 place-items-center rounded-xl border border-[#2F3D4C] text-[#E6EDF3] hover:bg-[#263344] md:hidden ${dark.focus}`}>
          {open ? <X aria-hidden className="h-5 w-5" /> : <Menu aria-hidden className="h-5 w-5" />}
        </button>
      </div>
    </div>
    {open && <nav id="menu-secciones" aria-label="Secciones" className="border-t border-[#2F3D4C] px-4 pb-3 pt-2 md:hidden">
      <div className="mx-auto flex max-w-6xl flex-col [&>a]:py-3 [&>a]:text-base">{items}</div>
    </nav>}
  </header>;
}
