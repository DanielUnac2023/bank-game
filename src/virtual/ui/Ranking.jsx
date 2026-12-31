import { netWorth } from '../rules.js';

export function ranking(game) {
  return [...game.players].sort(
    (a, b) => (b.id === game.winner) - (a.id === game.winner) || netWorth(game, b.id) - netWorth(game, a.id),
  );
}

export default function Ranking({ game }) {
  return (
    <ol className="card ranking">
      {ranking(game).map((p) => (
        <li key={p.id}>
          {p.token} {p.name}: <strong>${netWorth(game, p.id)}</strong> {p.out && '(quiebra)'}
        </li>
      ))}
    </ol>
  );
}
