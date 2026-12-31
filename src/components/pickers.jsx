import { useState } from 'react';
import { BUILDINGS, GROUPS } from '../game/config.js';
import { canBuild, getBuildings } from '../game/engine.js';

const QUICK = [10, 50, 100, 500];

export function AmountPicker({ confirmLabel, onConfirm }) {
  const [amount, setAmount] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm(Number(amount));
      }}
    >
      <div className="row">
        <input
          type="number"
          inputMode="numeric"
          min="1"
          step="1"
          required
          aria-label="Monto"
          placeholder="Monto"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <button type="button" onClick={() => setAmount('')}>
          Borrar
        </button>
      </div>
      <div className="grid">
        {QUICK.map((q) => (
          <button type="button" key={q} onClick={() => setAmount(String(Number(amount) + q))}>
            +{q}
          </button>
        ))}
      </div>
      <button className="primary">{confirmLabel}</button>
    </form>
  );
}

// Casa u hotel → color → confirmar. El precio sale de la configuración.
export function BuildingPicker({ game, playerId, mode, onConfirm }) {
  const [type, setType] = useState('house');
  const [groupId, setGroupId] = useState(null);
  const delta = mode === 'buy' ? 1 : -1;
  const owned = getBuildings(game)[playerId];
  const price = (id) => game.config.prices[id][type][mode];
  const verb = mode === 'buy' ? 'Comprar' : 'Vender';

  return (
    <>
      <div className="row">
        {Object.entries(BUILDINGS).map(([id, label]) => (
          <button
            key={id}
            className={type === id ? 'choice active' : 'choice'}
            aria-pressed={type === id}
            onClick={() => {
              setType(id);
              setGroupId(null);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid two">
        {GROUPS.map((g) => (
          <button
            key={g.id}
            className={groupId === g.id ? 'color active' : 'color'}
            aria-pressed={groupId === g.id}
            disabled={!canBuild(game, playerId, g.id, type, delta)}
            onClick={() => setGroupId(g.id)}
          >
            <span
              className="swatch"
              style={{ background: `linear-gradient(90deg, ${g.colors[0]} 50%, ${g.colors[1]} 50%)` }}
            />
            {g.name}
            <strong>${price(g.id)}</strong>
            <small>
              Tiene {owned[g.id].house} casas, {owned[g.id].hotel} hoteles
            </small>
          </button>
        ))}
      </div>
      <button className="primary" disabled={!groupId} onClick={() => onConfirm(groupId, type)}>
        {groupId ? `${verb} por $${price(groupId)}` : 'Elige un color'}
      </button>
    </>
  );
}
