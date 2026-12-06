import Link from "next/link";

// Empty searches and lists say what is missing and what to do next, never just "nothing here".
// For a search: title "No encontramos … que coincidan con «texto»" and a hint with the next step.
// #165: tone "dark" for the screens with the dark neutral theme.
export function EmptyState({ title, hint, action, tone }: { title: string; hint?: string; action?: { href: string; label: string }; tone?: "dark" }) {
  const d = tone === "dark";
  return <div className={`rounded-2xl border border-dashed p-5 text-sm ${d ? "border-[#2F3D4C] bg-[#202B38]/60" : "border-white/15"}`}>
    <p className={`font-semibold ${d ? "text-[#E6EDF3]" : "text-slate-200"}`}>{title}</p>
    {(hint || action) && <p className={`mt-1 ${d ? "text-[#9FB0C2]" : "text-slate-400"}`}>{hint}{hint && action ? " " : ""}{action && <Link href={action.href} className={`${d ? "font-semibold text-[#7DD3FC]" : "text-sky-300"} hover:underline`}>{action.label}</Link>}</p>}
  </div>;
}
