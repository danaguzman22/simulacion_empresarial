import { SecretReveal } from "@/features/secrets/components/SecretReveal";
import { selectedResponsibilities } from "@/features/cards/domain/card";
import { RoleCardView } from "@/features/cards/components/RoleCardView";
import type { readAssignedCard } from "../repositories/student.repository";
import { StudentRefresh } from "./StudentRefresh";
import { StudentClock } from "./StudentClock";
import { AbilityUseButton } from "@/features/abilities/components/AbilityUseButton";
import { cardAccent } from "@/features/cards/domain/archetype";
import { dark } from "@/components/shared/dark-theme";

// #106: the participant's own card as a card. It receives only readAssignedCard's projection: never the secret
// objective (it is revealed through SecretReveal, which asks the server each time) nor other departments' cards.
// Pilot front (#37, #40): the same card in "player" size and the theme tone, one column on the phone; on the PC the
// card is wider and the right column stays in view (sticky). Highlights in the archetype color.
export function StudentCard({ data }: { data: NonNullable<Awaited<ReturnType<typeof readAssignedCard>>> }) {
  const { card, game, teammates } = data;
  const accent = cardAccent(card);
  const panel = `${dark.card} p-5`;
  // The game name, status and back link live in the game layout (/alumno/partidas/[id]/layout.tsx).
  return <div>
    <StudentClock clock={data.clock} gameActive={game.status === "active" || game.status === "paused"} accent={accent} />
    <div className="mt-4 grid items-start gap-5 md:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:grid-cols-[30rem_minmax(0,1fr)]">
      <RoleCardView card={card} size="player" tone="theme" secret={<SecretReveal key={card.id} gameId={game.id} summary={data.reveal} />} abilityStates={data.abilities}
        abilityAction={index => { const state = data.abilities[index]; return state?.usable ? <AbilityUseButton gameId={game.id} abilityIndex={index} name={card.abilities[index].name} accent={accent}
          remainingText={state.remaining === null ? "" : state.remaining === 1 ? "Es el último uso." : `Quedan ${state.remaining}.`} /> : null; }} />
      <div className="space-y-4 md:sticky md:top-24">
        {card.description && <section className={panel}><h2 className="text-base font-extrabold">Descripción</h2><p className={`mt-2 whitespace-pre-wrap text-sm ${dark.soft}`}>{card.description}</p></section>}
        <section className={panel}><h2 className="text-base font-extrabold">Responsabilidades</h2><ul className={`mt-2 list-inside list-disc space-y-1 text-sm ${dark.soft}`}>{selectedResponsibilities(card).map(r => <li key={r}>{r}</li>)}</ul></section>
        {[["Información pública", card.publicInformation], ["Información privada del departamento", card.privateInformation]].map(([title, text]) => text && <section key={title} className={panel}><h2 className="text-base font-extrabold">{title}</h2><p className={`mt-2 whitespace-pre-wrap text-sm ${dark.soft}`}>{text}</p></section>)}
        <section className={panel}><h2 className="text-base font-extrabold">Integrantes del equipo</h2><ul className={`mt-2 text-sm ${dark.soft}`}>{teammates.map((m, i) => <li key={i}>{m.name}</li>)}</ul></section>
      </div>
    </div>
    <StudentRefresh />
  </div>;
}
