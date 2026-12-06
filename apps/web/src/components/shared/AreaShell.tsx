import type { ReactNode } from "react";
import { dark } from "./dark-theme";
import { SectionTabs, type SectionTab } from "./SectionTabs";

// D-44: every area of the app has the same pattern: a title, a menu of sections (tabs) and one section per screen,
// never everything stacked. Used by the area layouts; each page renders only its own section.
// #165: tone "dark" is the dark neutral theme, with a top bar (header) and tabs that wrap on the phone.
// #176: bottomNav is a bar fixed at the bottom on the phone (the participant's), with room left for it.
export function AreaShell({ title, description, tabsLabel, tabs, children, tone, header, bottomNav }: { title: string; description?: string; tabsLabel: string; tabs: SectionTab[]; children: ReactNode; tone?: "dark"; header?: ReactNode; bottomNav?: ReactNode }) {
  if (tone === "dark") return <div className={`min-h-screen font-sans ${dark.page}`}>
    {header}
    <main className={`mx-auto max-w-6xl px-4 pt-8 ${bottomNav ? "pb-28 md:pb-8" : "pb-8"}`}>
      <h1 className="text-3xl font-extrabold">{title}</h1>
      {description && <p className={`mt-2 text-sm ${dark.muted}`}>{description}</p>}
      <SectionTabs label={tabsLabel} tabs={tabs} tone="panel" wrap />
      <div className="mt-6">{children}</div>
    </main>
    {bottomNav}
  </div>;
  return <main className="min-h-screen bg-slate-950 px-5 py-8 text-white"><div className="mx-auto max-w-4xl">
    <h1 className="text-3xl font-black">{title}</h1>
    {description && <p className="mt-2 text-sm text-slate-400">{description}</p>}
    <SectionTabs label={tabsLabel} tabs={tabs} />
    <div className="mt-6">{children}</div>
  </div></main>;
}
