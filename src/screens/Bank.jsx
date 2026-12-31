import { useState } from 'react';
import { getBalances, nameOf } from '../game/engine.js';
import { saveLayout } from '../storage.js';
import Sheet from '../components/Sheet.jsx';
import { AmountPicker, BuildingPicker } from '../components/pickers.jsx';
import History from './History.jsx';

export default function Bank({ game, dispatch, onFinish, extra }) {
  const [playerId, setPlayerId] = useState(game.players[0].id);
  const [open, setOpen] = useState(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [layoutReset, setLayoutReset] = useState(false);
  const balances = getBalances(game);
  const { salary, incomeTax, luxuryTax } = game.config;
  const name = nameOf(game, playerId);

  const done = async (action) => {
    if (await dispatch(action)) setOpen(null);
  };
  const bank = (type, data) => done({ type, playerId, ...data });

  return (
    <main className="page">
      <h1>Banco</h1>

      <div className="players wrap">
        {game.players.map((p) => (
          <button
            key={p.id}
            className={p.id === playerId ? 'chip active' : 'chip'}
            aria-pressed={p.id === playerId}
            onClick={() => setPlayerId(p.id)}
          >
            <span>{p.name}</span>
            <strong>${balances[p.id]}</strong>
          </button>
        ))}
      </div>

      <div className="grid two">
        <button className="action gain" onClick={() => bank('salary')}>
          🏁 Paso por salida<strong>+${salary}</strong>
        </button>
        <button className="action" onClick={() => setOpen('sell')}>
          🏚️ Vender casa u hotel
        </button>
        <button className="action" onClick={() => bank('incomeTax')}>
          🧾 Impuesto sobre la renta<strong>−${incomeTax}</strong>
        </button>
        <button className="action" onClick={() => bank('luxuryTax')}>
          💎 Impuesto de lujo<strong>−${luxuryTax}</strong>
        </button>
        <button className="action" onClick={() => setOpen('pay')}>
          ➕ Pagar otro monto
        </button>
        <button className="action" onClick={() => setOpen('charge')}>
          ➖ Cobrar otro monto
        </button>
      </div>

      <h2>Corregir movimientos</h2>
      <History game={game} onUndo={(entryId) => dispatch({ type: 'undo', entryId })} />

      {extra}
      <button
        onClick={() => {
          saveLayout(null);
          setLayoutReset(true);
        }}
      >
        {layoutReset ? 'Botones restablecidos ✓' : 'Restablecer botones flotantes'}
      </button>
      <button className="danger" onClick={() => setConfirmEnd(true)}>
        Terminar partida
      </button>

      {open === 'sell' && (
        <Sheet title={`${name} vende`} onClose={() => setOpen(null)}>
          <BuildingPicker
            game={game}
            playerId={playerId}
            mode="sell"
            onConfirm={(groupId, building) => bank('sell', { groupId, building })}
          />
        </Sheet>
      )}
      {open === 'pay' && (
        <Sheet title={`El banco le paga a ${name}`} onClose={() => setOpen(null)}>
          <AmountPicker confirmLabel="Pagar" onConfirm={(amount) => bank('bankPay', { amount })} />
        </Sheet>
      )}
      {open === 'charge' && (
        <Sheet title={`El banco le cobra a ${name}`} onClose={() => setOpen(null)}>
          <AmountPicker confirmLabel="Cobrar" onConfirm={(amount) => bank('bankCharge', { amount })} />
        </Sheet>
      )}
      {confirmEnd && (
        <Sheet title="¿Terminar la partida?" onClose={() => setConfirmEnd(false)}>
          <p>Se mostrará el resumen final y se borrarán todos los datos.</p>
          <button className="primary danger" onClick={onFinish}>
            Terminar y borrar
          </button>
        </Sheet>
      )}
    </main>
  );
}
