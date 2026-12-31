import { getStats } from '../game/engine.js';

export default function Summary({ game, onClose }) {
  return (
    <main className="page">
      <h1>Resumen final</h1>
      <p>Se ordena por dinero en efectivo. Los datos de la partida ya se borraron.</p>
      <ol className="card ranking">
        {getStats(game).map((s) => (
          <li key={s.id}>
            {s.name}: <strong>${s.balance}</strong> ({s.houses} casas, {s.hotels} hoteles)
          </li>
        ))}
      </ol>
      <button className="primary" onClick={onClose}>
        Nueva partida
      </button>
    </main>
  );
}
