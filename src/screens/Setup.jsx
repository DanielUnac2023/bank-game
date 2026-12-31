import { useState } from 'react';
import { DEFAULT_CONFIG } from '../game/config.js';
import { createGame } from '../game/engine.js';
import ConfigFields from '../components/ConfigFields.jsx';

export default function Setup({ onStart, onBack }) {
  const [names, setNames] = useState(['', '']);
  const [config, setConfig] = useState(DEFAULT_CONFIG);

  const clean = names.map((n) => n.trim()).filter(Boolean);
  const repeated = new Set(clean.map((n) => n.toLowerCase())).size !== clean.length;

  const setName = (i, value) => setNames(names.map((n, j) => (j === i ? value : n)));

  const submit = (event) => {
    event.preventDefault();
    onStart(createGame(config, clean));
  };

  return (
    <form className="page" onSubmit={submit}>
      <button type="button" onClick={onBack}>
        ← Volver
      </button>
      <h1>Un solo dispositivo</h1>

      <section className="card">
        <h2>Jugadores</h2>
        {names.map((name, i) => (
          <div className="row" key={i}>
            <input
              aria-label={`Nombre del jugador ${i + 1}`}
              placeholder={`Jugador ${i + 1}`}
              maxLength="14"
              value={name}
              onChange={(e) => setName(i, e.target.value)}
            />
            {names.length > 2 && (
              <button
                type="button"
                aria-label={`Quitar jugador ${i + 1}`}
                onClick={() => setNames(names.filter((_, j) => j !== i))}
              >
                ✕
              </button>
            )}
          </div>
        ))}
        {names.length < 8 && (
          <button type="button" onClick={() => setNames([...names, ''])}>
            + Agregar jugador
          </button>
        )}
        {repeated && <p className="warn">Hay nombres repetidos.</p>}
      </section>

      <ConfigFields config={config} onChange={setConfig} />

      <button className="primary" disabled={clean.length < 2 || repeated}>
        Empezar partida
      </button>
    </form>
  );
}
