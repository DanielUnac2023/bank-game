import Sheet from '../../components/Sheet.jsx';
import { COLORS, inGroup, SQUARES } from '../board.js';
import { buildCost, mortgageValue, nameOf, rentOf, sellValue, unmortgageCost, whyNot } from '../rules.js';

const HELP = {
  start: 'Cada vez que pasas por aquí recibes el salario.',
  jail: 'Si estás solo de visita, no pasa nada. Retenido: saca dobles, paga la multa o usa un salvoconducto.',
  rest: 'Descanso: no pasa nada.',
  gojail: 'Vas directo al retén.',
  card: 'Sacas una carta Sorpresa.',
};

export default function SquareSheet({ game, squareId, selfId, dispatch, onClose }) {
  const square = SQUARES[squareId];
  const prop = game.props[squareId];

  if (!prop) {
    return (
      <Sheet title={square.name} onClose={onClose}>
        <p>{square.type === 'tax' ? `Pagas $${game.config[square.key]} al banco.` : HELP[square.type]}</p>
      </Sheet>
    );
  }

  const actions = [
    ['build', () => `Construir ${prop.houses === 4 ? 'hotel' : 'casa'} · $${buildCost(game, squareId)}`],
    ['sell', () => `Vender ${prop.houses === 5 ? 'hotel' : 'casa'} · +$${sellValue(game, squareId)}`],
    ['mortgage', () => `Hipotecar · +$${mortgageValue(squareId)}`],
    ['unmortgage', () => `Levantar hipoteca · $${unmortgageCost(squareId)}`],
  ].filter(([kind]) => {
    if (kind === 'build') return square.type === 'city' && !prop.mortgaged && prop.houses < 5;
    if (kind === 'sell') return prop.houses > 0;
    return kind === 'mortgage' ? !prop.mortgaged : prop.mortgaged;
  });

  return (
    <Sheet title={square.name} onClose={onClose}>
      {square.group !== undefined && (
        <div className="swatch" style={{ background: COLORS[square.group].color }} />
      )}
      <p>
        {square.place && `${square.place} · `}Precio ${square.price} · {prop.owner ? `de ${nameOf(game, prop.owner)}` : 'sin dueño'}
        {prop.mortgaged && ' · hipotecada'}
      </p>
      {square.type === 'city' && (
        <p>
          Arriendo actual: ${rentOf(game, squareId)}. Con todo el color se duplica, y sube con cada casa. El
          color tiene {inGroup(square.group).length} propiedades.
        </p>
      )}
      {square.type === 'transport' && <p>Arriendo: $25, $50, $100 o $200 según cuántos transportes tenga el dueño.</p>}
      {square.type === 'service' && <p>Arriendo: los dados × 4, o × 10 con los dos servicios.</p>}

      {prop.owner === selfId &&
        actions.map(([kind, label]) => {
          const reason = whyNot(game, selfId, kind, squareId);
          return (
            <div key={kind}>
              <button
                className="wide"
                disabled={Boolean(reason)}
                onClick={() => dispatch({ type: kind, square: squareId })}
              >
                {label()}
              </button>
              {reason && <small className="reason">{reason}</small>}
            </div>
          );
        })}
    </Sheet>
  );
}
