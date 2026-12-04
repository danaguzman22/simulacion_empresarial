import Link from "next/link";
import { gameNumber, gameStatusLabels, gameTypeLabels, type GameListItem } from "../domain/game";

export function GameList({ games }: { games: GameListItem[] }) {
  if (games.length === 0) {
    return <p className="rounded-3xl border border-dashed border-[#2F3D4C] p-10 text-center text-sm text-[#9FB0C2]">Esta campaña todavía no tiene partidas. Se crean con «Crear partida».</p>;
  }

  return (
    <ul className="space-y-4">
      {games.map((game) => (
        <li key={game.id}>
          <Link
            href={`/master/partidas/${game.id}`}
            className="block rounded-3xl border border-[#2F3D4C] bg-[#202B38] p-5 transition hover:border-[#2F3D4C] hover:bg-[#263344] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7DD3FC]"
          >
            <p className="text-xs font-black uppercase tracking-widest text-[#38BDF8]">Partida {gameNumber(game.sequence)}</p>
            <h3 className="mt-2 break-words text-xl font-black">{game.name}</h3>
            <p className="mt-2 text-sm text-[#C2CDD8]">{gameTypeLabels[game.type]} · {gameStatusLabels[game.status]}</p>
            {game.description && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-[#9FB0C2]">{game.description}</p>}
            <span className="mt-4 block text-xs font-black uppercase tracking-widest text-[#7DD3FC]">
              Abrir partida →
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
