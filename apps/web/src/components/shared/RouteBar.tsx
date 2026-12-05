import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { backCrumb, type Crumb } from "./Breadcrumbs";

// #128: the route of the Master's screens in one row: a small round "←" button (to the previous level that has a
// link, same rule as Breadcrumbs) and the route next to it. Gray parts, light blue on hover, the current one white.
// On the phone only the previous level: "← <anterior>", in one line.
export function RouteBar({ items }: { items: Crumb[] }) {
  const back = backCrumb(items);
  return <div className="flex min-w-0 items-center gap-3 text-sm">
    {back && <Link href={back.href} aria-label={`Volver a ${back.label}`} title={`Volver a ${back.label}`}
      className="group flex min-w-0 shrink-0 items-center gap-3 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7DD3FC] max-sm:shrink">
      <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#2F3D4C] text-[#C2CDD8] transition group-hover:bg-[#263344] group-hover:text-[#E6EDF3]"><ArrowLeft className="h-4 w-4" /></span>
      <span className="truncate font-semibold text-[#9FB0C2] group-hover:text-[#7DD3FC] sm:hidden">{back.label}</span>
    </Link>}
    <nav aria-label="Ruta" className="hidden min-w-0 sm:block">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {items.map((item, i) => <li key={`${item.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
          {i > 0 && <span aria-hidden className="text-[#5B6B7D]">›</span>}
          {item.href && i < items.length - 1 ? <Link href={item.href} className="rounded text-[#9FB0C2] hover:text-[#7DD3FC] focus-visible:outline-2 focus-visible:outline-[#7DD3FC]">{item.label}</Link>
            : <span aria-current={i === items.length - 1 ? "page" : undefined} className={i === items.length - 1 ? "font-semibold text-[#E6EDF3]" : "text-[#9FB0C2]"}>{item.label}</span>}
        </li>)}
      </ol>
    </nav>
  </div>;
}
