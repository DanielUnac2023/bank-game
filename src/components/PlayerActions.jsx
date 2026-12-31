import { useRef, useState } from 'react';
import { BANK } from '../game/config.js';
import { nameOf } from '../game/engine.js';
import { loadLayout, saveLayout } from '../storage.js';
import Sheet from './Sheet.jsx';
import { AmountPicker, BuildingPicker } from './pickers.jsx';

const SIZE = 66;
const ACTIONS = [
  { id: 'pay', icon: '💸', label: 'Pagar', color: '#2563eb' },
  { id: 'build', icon: '🏠', label: 'Comprar', color: '#16a34a' },
  { id: 'collect', icon: '🤲', label: 'Me pagan', color: '#d97706' },
  { id: 'payAll', icon: '🎁', label: 'A todos', color: '#9333ea' },
  { id: 'jail', icon: '🚔', label: 'Cárcel', color: '#475569' },
];

// Posiciones en fracciones (0 a 1) del área libre; por defecto, una fila abajo.
const DEFAULT_LAYOUT = Object.fromEntries(
  ACTIONS.map((a, i) => [a.id, { x: i / (ACTIONS.length - 1), y: 1 }]),
);

const clamp = (v) => Math.min(1, Math.max(0, v));

export default function PlayerActions({ game, playerId, dispatch }) {
  const [layout, setLayout] = useState(() => ({ ...DEFAULT_LAYOUT, ...loadLayout() }));
  const [open, setOpen] = useState(null);
  const [target, setTarget] = useState(null);
  const area = useRef(null);
  const drag = useRef(null);

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startX: e.clientX, startY: e.clientY, moved: false };
  };

  const onPointerMove = (e, id) => {
    const d = drag.current;
    if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 8) return;
    d.moved = true;
    const rect = area.current.getBoundingClientRect();
    const position = {
      x: clamp((e.clientX - rect.left - SIZE / 2) / (rect.width - SIZE)),
      y: clamp((e.clientY - rect.top - SIZE / 2) / (rect.height - SIZE)),
    };
    setLayout((current) => {
      const next = { ...current, [id]: position };
      saveLayout(next);
      return next;
    });
  };

  const onClick = (id) => {
    const moved = drag.current?.moved;
    drag.current = null;
    if (moved) return;
    setTarget(null);
    setOpen(id);
  };

  const close = () => setOpen(null);
  const done = async (action) => {
    if (await dispatch(action)) close();
  };
  const others = game.players.filter((p) => p.id !== playerId);
  const name = nameOf(game, playerId);

  return (
    <>
      <div className="floating-area" ref={area}>
        {ACTIONS.map((a) => (
          <button
            key={a.id}
            className="bubble"
            style={{
              background: a.color,
              left: `calc((100% - ${SIZE}px) * ${layout[a.id].x})`,
              top: `calc((100% - ${SIZE}px) * ${layout[a.id].y})`,
            }}
            onPointerDown={onPointerDown}
            onPointerMove={(e) => onPointerMove(e, a.id)}
            onClick={() => onClick(a.id)}
          >
            <span aria-hidden="true">{a.icon}</span>
            <small>{a.label}</small>
          </button>
        ))}
      </div>

      {open === 'pay' && (
        <Sheet title={`${name} paga a…`} onClose={close}>
          <div className="grid two">
            {[...others, { id: BANK, name: 'Banco' }].map((p) => (
              <button
                key={p.id}
                className={target === p.id ? 'choice active' : 'choice'}
                aria-pressed={target === p.id}
                onClick={() => setTarget(p.id)}
              >
                {p.name}
              </button>
            ))}
          </div>
          {target && (
            <AmountPicker
              confirmLabel={`Pagar a ${nameOf(game, target)}`}
              onConfirm={(amount) => done({ type: 'pay', to: target, amount })}
            />
          )}
        </Sheet>
      )}
      {open === 'build' && (
        <Sheet title={`${name} compra`} onClose={close}>
          <BuildingPicker
            game={game}
            playerId={playerId}
            mode="buy"
            onConfirm={(groupId, building) => done({ type: 'buy', groupId, building })}
          />
        </Sheet>
      )}
      {open === 'collect' && (
        <Sheet title={`Todos le pagan a ${name}`} onClose={close}>
          <AmountPicker
            confirmLabel="Cobrar a cada uno"
            onConfirm={(amount) => done({ type: 'collect', amount })}
          />
        </Sheet>
      )}
      {open === 'payAll' && (
        <Sheet title={`${name} le paga a todos`} onClose={close}>
          <AmountPicker
            confirmLabel="Pagar a cada uno"
            onConfirm={(amount) => done({ type: 'payAll', amount })}
          />
        </Sheet>
      )}
      {open === 'jail' && (
        <Sheet title={`${name} sale de la cárcel`} onClose={close}>
          <button
            className="primary"
            onClick={() => done({ type: 'jail' })}
          >
            Pagar ${game.config.jailFine}
          </button>
        </Sheet>
      )}
    </>
  );
}
