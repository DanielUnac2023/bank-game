import { useEffect, useRef, useState } from 'react';
import { SQUARES } from '../board.js';

const positions = (game) => Object.fromEntries(game.players.map((p) => [p.id, p.pos]));

// El estado llega completo del servidor; aquí se "actúa" lo nuevo: primero los
// dados, luego la ficha casilla por casilla, y al final la carta.
export function useBoardAnimation(game) {
  const [shown, setShown] = useState(() => positions(game));
  const [rolling, setRolling] = useState(false);
  const [card, setCard] = useState(null);
  const [floats, setFloats] = useState([]);
  const seen = useRef(game.seq); // al recargar no se repite lo viejo
  const paths = useRef({});

  useEffect(() => {
    const fresh = game.events.filter((e) => e.seq > seen.current);
    seen.current = game.seq;
    for (const event of fresh) {
      if (event.type === 'move') (paths.current[event.playerId] ??= []).push(event);
      if (event.type === 'roll') setRolling(true);
      if (event.type === 'card') setCard(event);
      if (event.type === 'money') {
        const added = [
          { key: `${event.seq}-from`, playerId: event.from, delta: -event.amount },
          { key: `${event.seq}-to`, playerId: event.to, delta: event.amount },
        ];
        setFloats((list) => [...list, ...added]);
        setTimeout(() => setFloats((list) => list.filter((f) => !added.includes(f))), 2200);
      }
    }
  }, [game]);

  useEffect(() => {
    if (!rolling) return undefined;
    const timer = setTimeout(() => setRolling(false), 800);
    return () => clearTimeout(timer);
  }, [rolling, game.seq]);

  const moving = game.players.some((p) => shown[p.id] !== p.pos);

  useEffect(() => {
    if (rolling || !moving) return undefined;
    const timer = setTimeout(() => {
      const next = {};
      for (const player of game.players) {
        const path = paths.current[player.id];
        const step = path?.[0];
        if (!step) next[player.id] = player.pos;
        else {
          next[player.id] = step.direct ? step.to : (shown[player.id] + 1) % SQUARES.length;
          if (next[player.id] === step.to) path.shift();
        }
      }
      setShown(next);
    }, 170);
    return () => clearTimeout(timer);
  }, [shown, rolling, moving, game]);

  const busy = rolling || moving;

  useEffect(() => {
    if (!card || busy) return undefined;
    const timer = setTimeout(() => setCard(null), 3500);
    return () => clearTimeout(timer);
  }, [card, busy]);

  return { shown, rolling, busy, card: busy ? null : card, floats };
}
