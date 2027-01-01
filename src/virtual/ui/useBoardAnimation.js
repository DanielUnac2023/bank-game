import { useEffect, useRef, useState } from 'react';
import { advance, captionOf, delayOf, init, needsPlayback, receive } from '../timeline.js';
import { nameOf } from '../rules.js';

// Devuelve la partida tal como debe verse en este momento de la secuencia.
export function useBoardAnimation(game) {
  const [stage, setStage] = useState(() => init(game)); // al recargar no se repite lo viejo
  const [floats, setFloats] = useState([]);
  const latest = useRef(game);
  const floated = useRef(game.seq);
  latest.current = game;

  useEffect(() => setStage((s) => receive(s, game)), [game]);

  useEffect(() => {
    if (!stage.queue.length) return undefined;
    const head = stage.queue[0].seq;
    const timer = setTimeout(
      () => setStage((s) => (s.queue[0]?.seq === head ? advance(s, latest.current) : s)),
      delayOf(stage),
    );
    return () => clearTimeout(timer);
  }, [stage]);

  // La plata que sube o baja aparece cuando la secuencia llega a ese cobro.
  useEffect(() => {
    const due = latest.current.events.filter(
      (e) => e.type === 'money' && e.seq > floated.current && e.seq <= stage.presented,
    );
    floated.current = Math.max(floated.current, stage.presented);
    for (const event of due) {
      const added = [
        { key: `${event.seq}-from`, playerId: event.from, delta: -event.amount },
        { key: `${event.seq}-to`, playerId: event.to, delta: event.amount },
      ];
      setFloats((list) => [...list, ...added]);
      setTimeout(() => setFloats((list) => list.filter((f) => !added.includes(f))), 2200);
    }
  }, [stage.presented]);

  const busy = needsPlayback(stage, game);
  const display = busy
    ? {
        ...stage.settled,
        dice: stage.dice,
        events: game.events.filter((e) => e.seq <= stage.presented),
        players: stage.settled.players.map((p) => ({ ...p, money: stage.money[p.id] })),
      }
    : game;
  const head = stage.queue[0];

  return {
    display,
    shown: stage.pos,
    rolling: head?.type === 'roll' && stage.step !== 'result',
    busy,
    caption: captionOf(stage, (id) => nameOf(game, id)),
    card: head?.type === 'card' ? head : null,
    dismissCard: () => setStage((s) => (s.queue[0]?.type === 'card' ? advance(s, latest.current) : s)),
    floats,
  };
}
