// El servidor resuelve la jugada completa de una vez. Aquí se cuenta paso a paso:
// dados, ficha, carta y plata, en el mismo orden en que ocurrieron. Mientras
// tanto la pantalla sigue mostrando el estado anterior.
import { SQUARES } from './board.js';

const PLAYS = ['roll', 'move', 'card'];
const MAX_BACKLOG = 25;

export function init(game) {
  return {
    settled: game,
    queue: [],
    step: null,
    seen: game.seq,
    presented: game.seq,
    dice: game.dice,
    pos: Object.fromEntries(game.players.map((p) => [p.id, p.pos])),
    money: Object.fromEntries(game.players.map((p) => [p.id, p.money])),
  };
}

const freshEvents = (stage, game) => game.events.filter((e) => e.seq > stage.seen);

export const needsPlayback = (stage, game) =>
  stage.queue.length > 0 || freshEvents(stage, game).some((e) => PLAYS.includes(e.type));

export function receive(stage, game) {
  // Lo que no mueve fichas (pujas, casas, negocios) se ve de inmediato.
  if (!needsPlayback(stage, game)) return init(game);
  const queue = [...stage.queue, ...freshEvents(stage, game)];
  // Si el celular estuvo bloqueado no tiene sentido repetir todo.
  return queue.length > MAX_BACKLOG ? init(game) : { ...stage, queue, seen: game.seq };
}

const arrived = (stage, event) => stage.pos[event.playerId] === event.to;

export function delayOf(stage) {
  const event = stage.queue[0];
  if (event.type === 'roll') return stage.step === 'result' ? 1400 : 900;
  if (event.type === 'move') return arrived(stage, event) ? 800 : 220;
  return { card: 7000, money: 900, turn: 250 }[event.type] ?? 600;
}

export function advance(stage, latest) {
  const [event, ...rest] = stage.queue;
  if (!event) return stage;
  if (event.type === 'roll' && stage.step !== 'result') return { ...stage, step: 'result', dice: event.dice };
  if (event.type === 'move' && !arrived(stage, event)) {
    const next = event.direct ? event.to : (stage.pos[event.playerId] + 1) % SQUARES.length;
    return { ...stage, pos: { ...stage.pos, [event.playerId]: next } };
  }
  if (!rest.length) return init(latest);
  const money = { ...stage.money };
  if (event.type === 'money') {
    if (event.from in money) money[event.from] -= event.amount;
    if (event.to in money) money[event.to] += event.amount;
  }
  return { ...stage, queue: rest, step: null, presented: event.seq, money };
}

// Qué se le cuenta al jugador en este instante.
export function captionOf(stage, nameOf) {
  const event = stage.queue[0];
  if (!event) return null;
  if (event.type === 'roll') {
    const name = nameOf(event.playerId);
    if (stage.step !== 'result') return `${name} está lanzando los dados…`;
    const [a, b] = event.dice;
    return `${name} sacó ${a} + ${b} = ${a + b}${a === b ? ' (dobles)' : ''}`;
  }
  if (event.type === 'move' && !arrived(stage, event)) return `${nameOf(event.playerId)} avanza…`;
  if (event.type === 'card') return `${nameOf(event.playerId)} sacó ${event.title}`;
  return event.text;
}
