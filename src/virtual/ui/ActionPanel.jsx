import { useState } from 'react';
import Sheet from '../../components/Sheet.jsx';
import { SQUARES } from '../board.js';
import { current, nameOf, phaseOf, playerOf } from '../rules.js';
import { PropTag } from './Trade.jsx';

function Auction({ game, me, dispatch }) {
  const [custom, setCustom] = useState('');
  const { square, bid, leader, passed } = game.pending;
  const out = me.out || passed.includes(me.id);
  const offer = (amount) => dispatch({ type: 'bid', amount });

  return (
    <div className="panel auction">
      <p>
        🔨 Subasta de <PropTag id={square} />
      </p>
      <p className="bid" key={bid}>
        {leader ? `$${bid} · ${nameOf(game, leader)}` : 'Sin ofertas'}
      </p>
      {out ? (
        <p>Te retiraste de la subasta.</p>
      ) : (
        <>
          <div className="grid">
            {[10, 50, 100].map((step) => (
              <button key={step} disabled={bid + step > me.money} onClick={() => offer(bid + step)}>
                ${bid + step}
              </button>
            ))}
            <button className="danger" disabled={leader === me.id} onClick={() => dispatch({ type: 'pass' })}>
              Paso
            </button>
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              offer(Number(custom));
              setCustom('');
            }}
          >
            <input
              type="number"
              inputMode="numeric"
              min={bid + 1}
              max={me.money}
              required
              placeholder="Otra oferta"
              aria-label="Otra oferta"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
            <button>Ofrecer</button>
          </form>
        </>
      )}
    </div>
  );
}

// Lo que puedo hacer ahora mismo.
export default function ActionPanel({ game, selfId, dispatch, busy, caption }) {
  const [confirmQuit, setConfirmQuit] = useState(false);
  const me = playerOf(game, selfId);
  const phase = phaseOf(game);
  const turn = current(game);
  const mine = turn.id === selfId;
  const button = (type, label, extra = {}) => (
    <button className="primary" onClick={() => dispatch({ type })} {...extra}>
      {label}
    </button>
  );

  if (busy) {
    return (
      <div className="panel caption" role="status" key={caption}>
        {caption ?? '…'}
      </div>
    );
  }
  if (phase === 'over') return <div className="panel waiting">Partida terminada.</div>;
  if (me.out) return <div className="panel waiting">Quedaste por fuera. Puedes seguir mirando.</div>;

  if (phase === 'debt') {
    const debt = game.debts.find((d) => d.from === selfId);
    if (!debt) {
      return <div className="panel waiting">Esperando que {nameOf(game, game.debts[0].from)} pague su deuda.</div>;
    }
    return (
      <div className="panel">
        <p className="warn">
          Debes ${debt.amount} a {nameOf(game, debt.to)} ({debt.reason}).
        </p>
        <p>Si no te alcanza, vende casas, hipoteca o negocia.</p>
        {button('payDebt', `Pagar $${debt.amount}`, { disabled: me.money < debt.amount })}
        <button className="danger wide" onClick={() => setConfirmQuit(true)}>
          Declararme en quiebra
        </button>
        {confirmQuit && (
          <Sheet title="¿Declararte en quiebra?" onClose={() => setConfirmQuit(false)}>
            <p>Sales de la partida y tus propiedades pasan a {nameOf(game, debt.to)}. No se puede deshacer.</p>
            <button
              className="primary danger"
              onClick={() => {
                setConfirmQuit(false);
                dispatch({ type: 'bankrupt' });
              }}
            >
              Sí, salir de la partida
            </button>
          </Sheet>
        )}
      </div>
    );
  }

  if (phase === 'auction') return <Auction game={game} me={me} dispatch={dispatch} />;

  if (!mine) {
    return (
      <div className="panel waiting">
        Turno de {turn.token} {turn.name}
      </div>
    );
  }

  if (phase === 'buy') {
    const square = SQUARES[game.pending.square];
    return (
      <div className="panel">
        <p>
          <PropTag id={square.id} /> está libre.
        </p>
        {button('buy', `Comprar por $${square.price}`, { disabled: me.money < square.price })}
        <button className="wide" onClick={() => dispatch({ type: 'decline' })}>
          No comprar (subastar)
        </button>
      </div>
    );
  }

  if (phase === 'end') return <div className="panel">{button('endTurn', 'Terminar turno')}</div>;

  return (
    <div className="panel">
      {button('roll', game.doubles ? '🎲 Dobles: lanza otra vez' : '🎲 Lanzar dados')}
      {me.inJail && (
        <div className="row">
          <button className="wide" onClick={() => dispatch({ type: 'payFine' })}>
            Pagar multa ${game.config.jailFine}
          </button>
          {me.passes > 0 && (
            <button className="wide" onClick={() => dispatch({ type: 'useCard' })}>
              Usar salvoconducto
            </button>
          )}
        </div>
      )}
    </div>
  );
}
