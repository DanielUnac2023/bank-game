import { COLORS, SQUARES } from '../board.js';

export const PLAYER_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6'];
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };

// Fila y columna de cada casilla. En pantallas anchas, el anillo de 11x11 con la
// Salida abajo a la derecha. En el celular, una S de 4 columnas que sube desde
// abajo y regresa por la quinta columna, cerrando el recorrido.
function ringCell(i) {
  if (i <= 10) return [11, 11 - i];
  if (i <= 20) return [21 - i, 1];
  if (i <= 30) return [1, i - 19];
  return [i - 29, 11];
}

function snakeCell(i) {
  if (i >= 32) return [i - 31, 5];
  const row = 8 - Math.floor(i / 4);
  const column = row % 2 === 0 ? 4 - (i % 4) : 1 + (i % 4);
  return [row, column];
}

const LAYOUTS = { ring: { cell: ringCell, rows: 11, columns: 11 }, snake: { cell: snakeCell, rows: 8, columns: 5 } };

// La línea que une las casillas en orden, para que el camino se entienda.
const snakePath = `${SQUARES.map((s) => {
  const [row, column] = snakeCell(s.id);
  return `${s.id ? 'L' : 'M'}${(column - 0.5) * 20} ${(row - 0.5) * 12.5}`;
}).join(' ')} Z`;

export const colorOfPlayer = (game, id) => PLAYER_COLORS[game.players.findIndex((p) => p.id === id)];

export function Dice({ game, rolling }) {
  return (
    <div className="dice">
      {(game.dice ?? [1, 1]).map((value, i) => (
        <Die key={i} value={value} rolling={rolling} />
      ))}
    </div>
  );
}

function Die({ value, rolling }) {
  return (
    <div className={rolling ? 'die rolling' : 'die'} aria-label={rolling ? 'Lanzando' : `Dado: ${value}`}>
      {(PIPS[value] ?? []).map((spot) => (
        <i key={spot} style={{ gridArea: `${Math.ceil(spot / 3)} / ${((spot - 1) % 3) + 1}` }} />
      ))}
    </div>
  );
}

export default function Board({ game, snake, shown, rolling, card, onSquare, children }) {
  const players = game.players.filter((p) => !p.out);
  const { cell, rows, columns } = LAYOUTS[snake ? 'snake' : 'ring'];
  return (
    <div className={snake ? 'board snake' : 'board ring'}>
      {snake && (
        <svg className="path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d={snakePath} vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      {SQUARES.map((square) => {
        const [row, column] = cell(square.id);
        const prop = game.props[square.id];
        return (
          <button
            key={square.id}
            data-square={square.id}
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

      {!snake && (
        <div className="center">
          <Dice game={game} rolling={rolling} />
          <strong className="title">Magnate Casero</strong>
          {children}
        </div>
      )}
      {card && (
          <div className="card-flip" key={card.seq} role="status">
            <strong>{card.title}</strong>
            <span>{card.text}</span>
          </div>
      )}

      <div className="tokens" aria-hidden="true">
        {players.map((p, i) => {
          const [row, column] = cell(shown[p.id]);
          return (
            <span
              key={p.id}
              className={game.players[game.turn].id === p.id ? 'token turn' : 'token'}
              style={{
                left: `calc(${((column - 1) * 100) / columns}% + ${(i % 3) * (snake ? 5 : 2.2)}%)`,
                top: `calc(${((row - 1) * 100) / rows}% + ${1 + Math.floor(i / 3) * (snake ? 3 : 3.5)}%)`,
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
