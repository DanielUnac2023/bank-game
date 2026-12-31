import { useState } from 'react';
import { getBalances } from '../game/engine.js';
import History from '../screens/History.jsx';
import Stats from '../screens/Stats.jsx';
import Bank from '../screens/Bank.jsx';
import PlayerActions from './PlayerActions.jsx';

// La mesa de juego, igual en los dos modos. Con onSelect (un solo dispositivo)
// se elige por quién actúan los botones; en línea, cada uno actúa por sí mismo.
export default function Table({ game, selfId, onSelect, isBanker, dispatch, onFinish, extra }) {
  const [tab, setTab] = useState('history');
  const balances = getBalances(game);
  const tabs = [
    ['history', '📜', 'Historial'],
    ['stats', '📊', 'Estadísticas'],
    ...(isBanker ? [['bank', '🏦', 'Banco']] : []),
  ];

  return (
    <div className="app">
      {tab === 'history' && (
        <>
          <header className="players">
            {game.players.map((p) => (
              <button
                key={p.id}
                className={p.id === selfId ? 'chip active' : 'chip'}
                aria-pressed={p.id === selfId}
                onClick={() => onSelect?.(p.id)}
              >
                <span>{p.name}</span>
                <strong>${balances[p.id]}</strong>
              </button>
            ))}
          </header>
          <History game={game} />
          <PlayerActions game={game} playerId={selfId} dispatch={dispatch} />
        </>
      )}
      {tab === 'stats' && (
        <Stats game={game} dispatch={dispatch} canPay={(debt) => isBanker || debt.from === selfId} />
      )}
      {tab === 'bank' && <Bank game={game} dispatch={dispatch} onFinish={onFinish} extra={extra} />}

      <nav className="tabs">
        {tabs.map(([id, icon, label]) => (
          <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
            <span aria-hidden="true">{icon}</span>
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
