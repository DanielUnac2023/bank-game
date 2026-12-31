import { COLORS, SQUARES } from '../board.js';

export const PLAYER_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6'];
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };

// Fila y columna (1 a 11) de cada casilla, en sentido horario desde arriba.
function cell(i) {
  if (i <= 10) return [1, i + 1];
  if (i <= 20) return [i - 9, 11];
  if (i <= 30) return [11, 31 - i];
  return [41 - i, 1];
}

export const colorOfPlayer = (game, id) => PLAYER_COLORS[game.players.findIndex((p) => p.id === id)];

function Die({ value, rolling }) {
  return (
    <div className={rolling ? 'die rolling' : 'die'} aria-label={rolling ? 'Lanzando' : `Dado: ${value}`}>
      {(PIPS[value] ?? []).map((spot) => (
        <i key={spot} style={{ gridArea: `${Math.ceil(spot / 3)} / ${((spot - 1) % 3) + 1}` }} />
      ))}
    </div>
  );
}

export default function Board({ game, shown, rolling, card, onSquare, children }) {
  const players = game.players.filter((p) => !p.out);
  return (
    <div className="board">
      {SQUARES.map((square) => {
        const [row, column] = cell(square.id);
        const prop = game.props[square.id];
        return (
          <button
            key={square.id}
            className={`square t-${square.type}${prop?.mortgaged ? ' mortgaged' : ''}`}
            style={{
              gridArea: `${row} / ${column}`,
              '--owner': prop?.owner ? colorOfPlayer(game, prop.owner) : 'transparent',
            }}
            aria-label={square.name}
            onClick={() => onSquare(square.id)}
          >
            {square.group !== undefined && <span className="band" style={{ background: COLORS[square.group].color }} />}
            {square.icon && <span className="icon">{square.icon}</span>}
            <span className="label">{square.short ?? square.name}</span>
            {prop?.houses > 0 && (
              <span className="buildings">{prop.houses === 5 ? '🏨' : '🏠'.repeat(prop.houses)}</span>
            )}
            {prop?.owner && <span className="owner" key={prop.owner} />}
          </button>
        );
      })}

      <div className="center">
        <div className="dice">
          {(game.dice ?? [1, 1]).map((value, i) => (
            <Die key={i} value={value} rolling={rolling} />
          ))}
        </div>
        <strong className="title">Magnate Casero</strong>
        {children}
        {card && (
          <div className="card-flip" key={card.seq} role="status">
            <strong>🎁 Sorpresa</strong>
            <span>{card.text}</span>
          </div>
        )}
      </div>

      <div className="tokens" aria-hidden="true">
        {players.map((p, i) => {
          const [row, column] = cell(shown[p.id]);
          return (
            <span
              key={p.id}
              className={game.players[game.turn].id === p.id ? 'token turn' : 'token'}
              style={{
                left: `calc(${((column - 1) * 100) / 11}% + ${(i % 3) * 2.4}%)`,
                top: `calc(${((row - 1) * 100) / 11}% + ${3 + Math.floor(i / 3) * 3.2}%)`,
                background: colorOfPlayer(game, p.id),
              }}
            >
              <span key={shown[p.id]} className="hop">
                {p.token}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
