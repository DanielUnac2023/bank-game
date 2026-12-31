import { useState } from 'react';
import { COLORS, PROPERTIES, SQUARES } from '../board.js';
import { active, nameOf } from '../rules.js';

const EMPTY = { money: '', props: [] };

export function PropTag({ id }) {
  const { group, icon, name } = SQUARES[id];
  return (
    <>
      <span className="dot" style={{ background: group === undefined ? 'var(--muted)' : COLORS[group].color }} />
      {icon} {name}
    </>
  );
}

const summary = ({ money, props }) =>
  [money ? `$${money}` : '', ...props.map((id) => SQUARES[id].name)].filter(Boolean).join(', ') || 'nada';

function Side({ title, game, ownerId, value, onChange }) {
  const owned = PROPERTIES.filter((s) => game.props[s.id].owner === ownerId);
  const toggle = (id) =>
    onChange({
      ...value,
      props: value.props.includes(id) ? value.props.filter((p) => p !== id) : [...value.props, id],
    });
  return (
    <fieldset>
      <legend>{title}</legend>
      <input
        type="number"
        inputMode="numeric"
        min="0"
        step="1"
        placeholder="Dinero"
        aria-label={`${title}: dinero`}
        value={value.money}
        onChange={(e) => onChange({ ...value, money: e.target.value })}
      />
      {owned.map((s) => (
        <label className="check" key={s.id}>
          <input type="checkbox" checked={value.props.includes(s.id)} onChange={() => toggle(s.id)} />
          <span>
            <PropTag id={s.id} />
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export default function Trade({ game, selfId, dispatch }) {
  const [to, setTo] = useState('');
  const [give, setGive] = useState(EMPTY);
  const [get, setGet] = useState(EMPTY);
  const others = active(game).filter((p) => p.id !== selfId);
  const offers = game.trades.filter((t) => t.to === selfId || t.from === selfId);

  const clean = (side) => ({ money: Number(side.money || 0), props: side.props });

  const send = async (e) => {
    e.preventDefault();
    if (await dispatch({ type: 'offer', to, give: clean(give), get: clean(get) })) {
      setGive(EMPTY);
      setGet(EMPTY);
    }
  };

  return (
    <main className="page">
      <h1>Negociar</h1>
      {offers.map((t) => (
        <section className="card" key={t.id}>
          <p>
            <strong>{t.from === selfId ? `Tu oferta a ${nameOf(game, t.to)}` : `${nameOf(game, t.from)} te ofrece`}</strong>
          </p>
          <p>
            {t.from === selfId ? 'Das' : 'Recibes'}: {summary(t.give)}
          </p>
          <p>
            {t.from === selfId ? 'Recibes' : 'Das'}: {summary(t.get)}
          </p>
          <div className="row">
            {t.to === selfId && (
              <button className="primary" onClick={() => dispatch({ type: 'accept', tradeId: t.id })}>
                Aceptar
              </button>
            )}
            <button className="danger" onClick={() => dispatch({ type: 'reject', tradeId: t.id })}>
              {t.to === selfId ? 'Rechazar' : 'Cancelar'}
            </button>
          </div>
        </section>
      ))}

      <form className="card" onSubmit={send}>
        <h2>Nueva oferta</h2>
        <div className="players wrap">
          {others.map((p) => (
            <button
              type="button"
              key={p.id}
              className={to === p.id ? 'chip active' : 'chip'}
              aria-pressed={to === p.id}
              onClick={() => {
                setTo(p.id);
                setGet(EMPTY);
              }}
            >
              {p.token} {p.name}
            </button>
          ))}
        </div>
        {others.some((p) => p.id === to) && (
          <>
            <Side title="Tú das" game={game} ownerId={selfId} value={give} onChange={setGive} />
            <Side title="Tú recibes" game={game} ownerId={to} value={get} onChange={setGet} />
            <button className="primary">Enviar oferta</button>
          </>
        )}
      </form>
    </main>
  );
}
