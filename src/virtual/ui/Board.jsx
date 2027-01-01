import { COLORS, SQUARES } from '../board.js';

export const PLAYER_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6'];
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };

// Fila y columna de cada casilla según la vista:
// - ring (pantallas anchas): anillo de 11x11 con la Salida abajo a la derecha.
// - snake (celular): S cerrada de 4 columnas que regresa por la quinta.
// - paged (celular): tramo de 10 casillas en S y 2 desvanecidas del siguiente.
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

function pagedCell(slot) {
  const row = 3 - Math.floor(slot / 4);
  const column = row === 2 ? 4 - (slot % 4) : 1 + (slot % 4);
  return [row, column];
}

export const PAGE_SIZE = 10;
export const PAGES = SQUARES.length / PAGE_SIZE;

const LAYOUTS = {
  ring: { cell: ringCell, rows: 11, columns: 11 },
  snake: { cell: snakeCell, rows: 8, columns: 5 },
  paged: { cell: pagedCell, rows: 3, columns: 4 },
};

// Flechas entre casillas seguidas, para que se vea hacia dónde se avanza.
function Flow({ cells, rows, columns, closed }) {
  const links = closed ? cells.length : cells.length - 1;
  return Array.from({ length: links }, (_, i) => {
    const [r1, c1] = cells[i];
    const [r2, c2] = cells[(i + 1) % cells.length];
    const turn = r1 !== r2 ? (r2 < r1 ? -90 : 90) : c2 < c1 ? 180 : 0;
    return (
      <span
        key={i}
        className="flow"
        aria-hidden="true"
        style={{
          left: `${(((c1 + c2) / 2 - 0.5) * 100) / columns}%`,
          top: `${(((r1 + r2) / 2 - 0.5) * 100) / rows}%`,
          rotate: `${turn}deg`,
          animationDelay: `${(i % 8) * 0.15}s`,
        }}
      />
    );
  });
}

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

export default function Board({ game, view, page, shown, rolling, card, onSquare, children }) {
  const { cell, rows, columns } = LAYOUTS[view];
  const paged = view === 'paged';
  const squares = paged
    ? Array.from({ length: PAGE_SIZE + 2 }, (_, i) => SQUARES[(page * PAGE_SIZE + i) % SQUARES.length])
    : SQUARES;
  const slot = (id) => (paged ? id - page * PAGE_SIZE : id);
  const players = game.players.filter((p) => !p.out);
  return (
    <div className={`board ${view}`}>
      {view !== 'ring' && (
        <Flow cells={squares.map((_, i) => cell(i))} rows={rows} columns={columns} closed={!paged} />
      )}
      {squares.map((square, index) => {
        const [row, column] = cell(index);
        const ghost = paged && index >= PAGE_SIZE;
        const prop = game.props[square.id];
        return (
          <button
            key={square.id}
            data-square={square.id}
            className={`square t-${square.type}${prop?.mortgaged ? ' mortgaged' : ''}${ghost ? ' ghost' : ''}`}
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

      {view === 'ring' && (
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
          const at = slot(shown[p.id]);
          if (paged && (at < 0 || at >= PAGE_SIZE)) return null;
          const [row, column] = cell(at);
          return (
            <span
              key={p.id}
              className={game.players[game.turn].id === p.id ? 'token turn' : 'token'}
              style={{
                left: `calc(${((column - 1) * 100) / columns}% + ${(i % 3) * { ring: 2.2, snake: 5, paged: 7 }[view]}%)`,
                top: `calc(${((row - 1) * 100) / rows}% + ${1 + Math.floor(i / 3) * { ring: 3.5, snake: 5, paged: 9 }[view]}%)`,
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
