// #174: rules of the Equipos screen (pure, covered by unit tests).
type Department = { id: string; name: string; department: string };
type Member = { cardId: string };

// "8 integrantes · 5 departamentos · 1 sin integrantes" (the last part only when some department is empty).
export function teamSummary(departments: Department[], members: Member[]) {
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const empty = departments.filter(d => !members.some(m => m.cardId === d.id)).length;
  return [plural(members.length, "integrante", "integrantes"), plural(departments.length, "departamento", "departamentos"), ...(empty ? [`${empty} sin integrantes`] : [])].join(" · ");
}

// The department name once (today it reads "Comercial — Comercial"): the department, and the card name only when it
// says something else.
export function departmentTitle(d: Department) {
  const title = d.department.trim() || d.name.trim();
  const other = d.name.trim() && d.name.trim().toLowerCase() !== title.toLowerCase() ? d.name.trim() : null;
  return { title, other };
}

// Up to two initials for the little circles ("Ana María Pérez" → "AM"; "alumno1" → "A").
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words.slice(0, 2).map(w => w[0]).join("") || "?").toUpperCase();
}

// The search of the member pickers: by name or e-mail, ignoring case and accents. An empty query matches nobody
// (the suggestions do not open by themselves) unless "all" is asked.
const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
export function matchCandidates<T extends { name: string; email: string }>(candidates: T[], query: string, all = false, limit = 50) {
  const q = fold(query.trim());
  if (!q && !all) return [];
  return candidates.filter(c => !q || fold(c.name).includes(q) || fold(c.email).includes(q)).slice(0, limit);
}

// The members that can be added to a game (active members of the institution not in it yet), with their e-mail.
export type Candidate = { id: string; name: string; email: string };
