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

  // Options inside a capsule, never filled like buttons ("Ingresar" stays the only highlighted button): a soft
  // background on hover, a very soft light blue background with light blue text for the current section.
  const state = (id: string) => active === id ? "bg-[#38BDF8]/10 text-[#7DD3FC]" : "text-[#C2CDD8] hover:bg-[#263344]/70 hover:text-[#E6EDF3]";
  const items = (shape: string) => homeSections.map(s => <a key={s.id} href={`#${s.id}`} onClick={e => go(e, s.id)} aria-current={active === s.id ? "true" : undefined}
    className={`${shape} font-semibold transition-colors ${dark.focus} ${state(s.id)}`}>{s.label}</a>);

  return <header
    onFocusCapture={() => setFocused(true)}
    onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false); }}
    className={`sticky top-0 z-40 border-b backdrop-blur ${dark.bar} transition-transform duration-300 ease-out motion-reduce:transition-none ${hidden ? "-translate-y-full" : "translate-y-0"}`}>
    {/* PC: three columns, the two sides equal (1fr), so the menu sits exactly in the middle whatever the widths of
        the logo and the tag. Phone: logo and, on the right, the tag and the menu button. */}
    <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
      <div className="justify-self-start">{logo}</div>
      <nav aria-label="Secciones" className="hidden items-center gap-1 rounded-full border border-[#2F3D4C] bg-[#1A2430] p-1 md:flex">{items("rounded-full px-4 py-1.5 text-sm")}</nav>
      <div className="ml-auto flex items-center gap-2 md:ml-0 md:justify-self-end">
        {/* A tag, not a button: no border, no hover, not focusable. Below the PC width it shows only "Versión piloto". */}
        <span className="rounded-full bg-[#38BDF8]/10 px-3 py-1 text-xs font-bold text-[#7DD3FC]">Versión piloto{invitation && <span className="hidden lg:inline"> · Acceso por invitación</span>}</span>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menu-secciones" aria-label={open ? "Cerrar menú" : "Abrir menú"}
          className={`grid h-11 w-11 place-items-center rounded-xl border border-[#2F3D4C] text-[#E6EDF3] hover:bg-[#263344] md:hidden ${dark.focus}`}>
          {open ? <X aria-hidden className="h-5 w-5" /> : <Menu aria-hidden className="h-5 w-5" />}
        </button>
      </div>
    </div>
    {open && <nav id="menu-secciones" aria-label="Secciones" className="border-t border-[#2F3D4C] px-4 pb-3 pt-2 md:hidden">
      <div className="mx-auto flex max-w-6xl flex-col gap-1">{items("rounded-xl px-3 py-3 text-base")}</div>
    </nav>}
  </header>;
}
