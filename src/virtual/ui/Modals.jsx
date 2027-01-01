import { COLORS, inGroup, SQUARES } from '../board.js';
import {
  buildCost,
  mortgageValue,
  nameOf,
  rentTable,
  sellValue,
  unmortgageCost,
  whyNot,
} from '../rules.js';

const HELP = {
  start: 'Cada vez que pasas por aquí recibes el salario.',
  jail: 'Si vas de visita no pasa nada. Preso: saca dobles, paga la multa o usa un salvoconducto.',
  rest: 'Descanso: no pasa nada.',
  gojail: 'Vas directo a la cárcel.',
  card: 'Sacas una carta del mazo.',
};

// Ventana centrada cuya tarjeta entra dando un giro completo.
export function Modal({ label, onClose, className = '', children }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className={`modal ${className}`} role="dialog" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" aria-label="Cerrar" onClick={onClose}>
          ✕
        </button>
        {children}
      </div>
    </div>
  );
}

const Row = ({ label, value, current }) => (
  <tr className={current ? 'current' : ''}>
    <td>{label}</td>
    <td>${value}</td>
  </tr>
);

function RentRows({ game, square, prop }) {
  if (square.type === 'transport') {
    const owned = SQUARES.filter((s) => s.type === 'transport' && game.props[s.id].owner === prop.owner).length;
    return [25, 50, 100, 200].map((value, i) => (
      <Row key={value} label={`Con ${i + 1} estación${i ? 'es' : ''}`} value={value} current={prop.owner && owned === i + 1} />
    ));
  }
  const [base, full, ...levels] = rentTable(square.price);
  const owns = prop.owner && inGroup(square.group).every((s) => game.props[s.id].owner === prop.owner);
  const labels = ['Con 1 casa', 'Con 2 casas', 'Con 3 casas', 'Con 4 casas', 'Con hotel'];
  return (
    <>
      <Row label="Arriendo" value={base} current={prop.owner && !owns} />
      <Row label="Con todo el color" value={full} current={owns && !prop.houses} />
      {levels.map((value, i) => (
        <Row key={labels[i]} label={labels[i]} value={value} current={prop.houses === i + 1} />
      ))}
    </>
  );
}

function Actions({ game, square, prop, selfId, dispatch }) {
  const actions = [
    ['build', `Construir ${prop.houses === 4 ? 'hotel' : 'casa'}`, () => `$${buildCost(game, square.id)}`],
    ['sell', `Vender ${prop.houses === 5 ? 'hotel' : 'casa'}`, () => `+$${sellValue(game, square.id)}`],
    ['mortgage', 'Hipotecar', () => `+$${mortgageValue(square.id)}`],
    ['unmortgage', 'Levantar hipoteca', () => `$${unmortgageCost(square.id)}`],
  ].filter(([kind]) => {
    if (kind === 'build') return square.type === 'city' && !prop.mortgaged && prop.houses < 5;
    if (kind === 'sell') return prop.houses > 0;
    return kind === 'mortgage' ? !prop.mortgaged : prop.mortgaged;
  });

  return actions.map(([kind, label, price]) => {
    const reason = whyNot(game, selfId, kind, square.id);
    return (
      <div key={kind}>
        <button className="wide" disabled={Boolean(reason)} onClick={() => dispatch({ type: kind, square: square.id })}>
          {label} · {price()}
        </button>
        {reason && <small className="reason">{reason}</small>}
      </div>
    );
  });
}

export function SquareModal({ game, squareId, selfId, dispatch, onClose }) {
  const square = SQUARES[squareId];
  const prop = game.props[squareId];
  const color = square.group === undefined ? undefined : COLORS[square.group].color;

  return (
    <Modal key={squareId} label={square.name} onClose={onClose} className={prop ? 'deed' : 'plain'}>
      <header className="deed-head" style={color && { background: color }}>
        {prop && <small>Título de propiedad</small>}
        {square.icon && <span className="big">{square.icon}</span>}
        <h2>{square.name}</h2>
        {square.place && <small>{square.place}</small>}
      </header>

      {!prop && (
        <p>{square.type === 'tax' ? `Pagas $${game.config[square.key]} al banco.` : HELP[square.type]}</p>
      )}

      {prop && (
        <>
          <p className="price">
            Precio ${square.price} · {prop.owner ? `Dueño: ${nameOf(game, prop.owner)}` : 'Disponible'}
            {prop.mortgaged && ' · HIPOTECADA'}
          </p>
          {square.type === 'service' ? (
            <p>
              Con 1 servicio: <strong>los dados × 4</strong>
              <br />
              Con los 2: <strong>los dados × 10</strong>
            </p>
          ) : (
            <table className="rents">
              <tbody>
                <RentRows game={game} square={square} prop={prop} />
              </tbody>
            </table>
          )}
          <p className="costs">
            {square.type === 'city' && (
              <>
                Casa ${game.config.prices[COLORS[square.group].tier].house.buy} · Hotel $
                {game.config.prices[COLORS[square.group].tier].hotel.buy} (más 4 casas)
                <br />
              </>
            )}
            Hipoteca ${mortgageValue(squareId)}
          </p>
          {prop.owner === selfId && (
            <Actions game={game} square={square} prop={prop} selfId={selfId} dispatch={dispatch} />
          )}
        </>
      )}
    </Modal>
  );
}

export function CardModal({ game, card, onClose }) {
  const luck = card.title === 'Suerte';
  return (
    <Modal key={card.seq} label={card.title} onClose={onClose} className={luck ? 'draw luck' : 'draw box'}>
      <span className="big">{luck ? '❓' : '🎁'}</span>
      <h2>{card.title}</h2>
      <small>{nameOf(game, card.playerId)} sacó:</small>
      <p>{card.text}</p>
      <button className="primary" onClick={onClose}>
        Continuar
      </button>
    </Modal>
  );
}

export function TurnModal({ game, selfId, onRoll, onClose }) {
  const me = game.players.find((p) => p.id === selfId);
  return (
    <Modal label="Es tu turno" onClose={onClose} className="turn-modal">
      <span className="big">{me.token}</span>
      <h2>{game.doubles ? '¡Dobles! Lanza otra vez' : 'Es tu turno'}</h2>
      {me.inJail && <p>Estás en la cárcel. Puedes lanzar para sacar dobles, o pagar la multa desde el tablero.</p>}
      <button className="primary" onClick={onRoll}>
        🎲 Lanzar dados
      </button>
    </Modal>
  );
}
