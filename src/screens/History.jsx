import { BANK } from '../game/config.js';
import { isUndone, nameOf } from '../game/engine.js';

const hour = (time) => new Date(time).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });

function describe(game, entry) {
  const { movements, to, from, debts, undoes } = entry;
  if (undoes) return { title: '↩ Corrección del banco', amount: null };
  if (to) {
    const total = movements.reduce((sum, m) => sum + m.amount, 0);
    return { title: `Todos → ${nameOf(game, to)}`, amount: total, debts };
  }
  if (from) {
    const total = movements.reduce((sum, m) => sum + m.amount, 0);
    return { title: `${nameOf(game, from)} → Todos`, amount: total };
  }
  const [m] = movements;
  return {
    title: `${nameOf(game, m.from)} → ${nameOf(game, m.to)}`,
    amount: m.amount,
    fromBank: m.from === BANK,
  };
}

export default function History({ game, onUndo }) {
  if (!game.entries.length) {
    return <p className="empty">Todavía no hay movimientos.</p>;
  }
  return (
    <ul className="history">
      {[...game.entries].reverse().map((entry) => {
        const { title, amount, debts, fromBank } = describe(game, entry);
        const undone = isUndone(game, entry.id);
        return (
          <li key={entry.id} className={undone ? 'card undone' : 'card'}>
            <time>{hour(entry.time)}</time>
            <div className="detail">
              <strong>{title}</strong>
              <span>{entry.label}</span>
              {debts?.map((d) => (
                <span className="warn" key={d.id}>
                  {nameOf(game, d.from)} quedó debiendo ${d.amount}
                </span>
              ))}
            </div>
            {amount !== null && <b className={fromBank ? 'amount gain' : 'amount'}>${amount}</b>}
            {onUndo && !entry.undoes && !undone && (
              <button onClick={() => onUndo(entry.id)}>Deshacer</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
