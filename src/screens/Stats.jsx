import { getDebts, getStats, nameOf } from '../game/engine.js';

export default function Stats({ game, dispatch, canPay }) {
  const debts = getDebts(game);
  return (
    <main className="page">
      <h1>Estadísticas</h1>

      {debts.length > 0 && (
        <section className="card">
          <h2>Deudas pendientes</h2>
          {debts.map((d) => (
            <div className="row" key={d.id}>
              <span>
                {nameOf(game, d.from)} le debe ${d.amount} a {nameOf(game, d.to)}
              </span>
              {canPay(d) && (
                <button onClick={() => dispatch({ type: 'payDebt', debtId: d.id })}>Pagar</button>
              )}
            </div>
          ))}
        </section>
      )}

      {getStats(game).map((s) => (
        <section className="card" key={s.id}>
          <div className="row">
            <h2>{s.name}</h2>
            <b className="balance">${s.balance}</b>
          </div>
          <dl>
            <div>
              <dt>Recibido</dt>
              <dd>${s.received}</dd>
            </div>
            <div>
              <dt>Pagado</dt>
              <dd>${s.paid}</dd>
            </div>
            <div>
              <dt>Casas</dt>
              <dd>{s.houses}</dd>
            </div>
            <div>
              <dt>Hoteles</dt>
              <dd>{s.hotels}</dd>
            </div>
            <div>
              <dt>Debe</dt>
              <dd>${s.owes}</dd>
            </div>
          </dl>
        </section>
      ))}
    </main>
  );
}
