import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../game/config.js';
import { CARDS, PROPERTIES, SQUARES } from './board.js';
import * as r from './rules.js';

// Fabrica un rng que entrega los dados pedidos.
const dice = (...values) => {
  let i = 0;
  return () => (values[i++] - 1) / 6;
};
const newGame = (names = ['Ana', 'Luis', 'Eva']) => r.createVirtualGame(DEFAULT_CONFIG, names, () => 0.5);
const own = (game, playerId, ...ids) => ids.forEach((id) => (game.props[id].owner = playerId));

describe('tablero', () => {
  it('tiene 40 casillas y 28 propiedades', () => {
    expect(SQUARES).toHaveLength(40);
    expect(PROPERTIES).toHaveLength(28);
  });
});

describe('turnos y compras', () => {
  it('mueve, compra y pasa el turno', () => {
    let game = r.act(newGame(), 'p1', { type: 'roll' }, dice(1, 2));
    expect(r.phaseOf(game)).toBe('buy');
    game = r.act(game, 'p1', { type: 'buy' });
    expect(game.props[3].owner).toBe('p1');
    expect(game.players[0].money).toBe(1430);
    game = r.act(game, 'p1', { type: 'endTurn' });
    expect(game.turn).toBe(1);
    expect(() => r.act(game, 'p1', { type: 'roll' })).toThrow('turno');
  });

  it('cobra arriendo y con dobles se vuelve a lanzar', () => {
    let game = newGame();
    own(game, 'p2', 6);
    game = r.act(game, 'p1', { type: 'roll' }, dice(3, 3));
    expect(game.players[1].money).toBe(1507);
    expect(r.phaseOf(game)).toBe('roll');
  });

  it('subasta lo que no se compra', () => {
    let game = r.act(newGame(), 'p1', { type: 'roll' }, dice(1, 2));
    game = r.act(game, 'p1', { type: 'decline' });
    game = r.act(game, 'p2', { type: 'bid', amount: 40 });
    expect(() => r.act(game, 'p3', { type: 'bid', amount: 40 })).toThrow();
    game = r.act(game, 'p1', { type: 'pass' });
    game = r.act(game, 'p3', { type: 'pass' });
    expect(game.props[3].owner).toBe('p2');
    expect(game.players[1].money).toBe(1460);
  });

  it('paga salario al dar la vuelta', () => {
    const start = newGame();
    start.players[0].pos = 38;
    own(start, 'p1', 1);
    const game = r.act(start, 'p1', { type: 'roll' }, dice(1, 2));
    expect(game.players[0]).toMatchObject({ pos: 1, money: 1700 });
  });

  it('tres dobles mandan al retén', () => {
    const start = newGame();
    start.doubles = 2;
    const game = r.act(start, 'p1', { type: 'roll' }, dice(2, 2));
    expect(game.players[0]).toMatchObject({ inJail: true, pos: 10 });
    expect(r.phaseOf(game)).toBe('end');
  });
});

describe('construir, hipotecar y negociar', () => {
  it('exige el color completo y construir parejo', () => {
    let game = newGame();
    own(game, 'p1', 1);
    expect(() => r.act(game, 'p1', { type: 'build', square: 1 })).toThrow('color');
    own(game, 'p1', 3);
    game = r.act(game, 'p1', { type: 'build', square: 1 });
    expect(() => r.act(game, 'p1', { type: 'build', square: 1 })).toThrow('parejo');
    expect(() => r.act(game, 'p1', { type: 'mortgage', square: 3 })).toThrow();
    expect(r.rentOf(game, 1)).toBe(25);
    game = r.act(game, 'p1', { type: 'sell', square: 1 });
    game = r.act(game, 'p1', { type: 'mortgage', square: 1 });
    expect(r.rentOf(game, 1)).toBe(0);
  });

  it('intercambia solo si la otra persona acepta', () => {
    let game = newGame();
    own(game, 'p1', 1);
    own(game, 'p2', 3);
    game = r.act(game, 'p1', { type: 'offer', to: 'p2', give: { money: 100 }, get: { props: [3] } });
    const { id } = game.trades[0];
    expect(() => r.act(game, 'p3', { type: 'accept', tradeId: id })).toThrow();
    game = r.act(game, 'p2', { type: 'accept', tradeId: id });
    expect(game.props[3].owner).toBe('p1');
    expect(game.players[1].money).toBe(1600);
  });

  it('rechaza ofertas con datos inválidos', () => {
    const game = newGame();
    for (const give of [{ money: -5 }, { money: 1.5 }, { props: [99] }, { props: 'x' }]) {
      expect(() => r.act(game, 'p1', { type: 'offer', to: 'p2', give })).toThrow();
    }
  });
});

describe('deudas y final', () => {
  it('la quiebra entrega las propiedades al acreedor y deja un ganador', () => {
    let game = newGame(['Ana', 'Luis']);
    game.players[0].money = 1;
    own(game, 'p2', 6);
    own(game, 'p1', 1);
    game = r.act(game, 'p1', { type: 'roll' }, dice(2, 4));
    expect(r.phaseOf(game)).toBe('debt');
    expect(() => r.act(game, 'p1', { type: 'endTurn' })).toThrow();
    game = r.act(game, 'p1', { type: 'bankrupt' });
    expect(game.winner).toBe('p2');
    expect(game.props[1].owner).toBe('p2');
  });

  it('el retiro de un jugador libera su turno', () => {
    const game = r.retire(newGame(), 'p1');
    expect(game.turn).toBe(1);
    expect(game.players[0].out).toBe(true);
  });
});

describe('reglas clásicas', () => {
  it('el banco tiene 32 casas y 12 hoteles', () => {
    let game = newGame();
    own(game, 'p1', 1, 3);
    for (const id of [6, 7, 9, 11, 12, 14, 16, 17]) game.props[id].houses = 4;
    expect(r.supply(game).houses).toBe(0);
    expect(() => r.act(game, 'p1', { type: 'build', square: 1 })).toThrow('casas');
    game.props[1].houses = game.props[3].houses = 5;
    game = r.act(game, 'p1', { type: 'sell', square: 1 });
    expect(game.props[1].houses).toBe(0);
    expect(game.players[0].money).toBe(1500 + 25 * 5);
  });

  it('cobra interés al recibir una hipotecada', () => {
    let game = newGame();
    own(game, 'p1', 1);
    game.props[1].mortgaged = true;
    game = r.act(game, 'p1', { type: 'offer', to: 'p2', give: { props: [1] } });
    game = r.act(game, 'p2', { type: 'accept', tradeId: game.trades[0].id });
    expect(game.players[1].money).toBe(1497);
  });
});

// Miles de jugadas al azar: ninguna debe dejar el juego en un estado imposible.
describe('partidas al azar', () => {
  it('mantienen el estado coherente', () => {
    let seed = 7;
    const rng = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const pick = (list) => list[Math.floor(rng() * list.length)];
    const types = ['roll', 'buy', 'decline', 'bid', 'pass', 'endTurn', 'payFine', 'useCard', 'payDebt',
      'bankrupt', 'build', 'sell', 'mortgage', 'unmortgage', 'offer', 'accept', 'reject'];
    let finished = 0;
    for (let match = 0; match < 25; match++) {
      let game = r.createVirtualGame({ ...DEFAULT_CONFIG, initialMoney: 120, salary: 20 }, ['a', 'b', 'c', 'd'], rng);
      for (let step = 0; step < 1500 && !game.winner; step++) {
        const player = pick(r.active(game));
        const type = rng() < 0.5 ? pick(['roll', 'buy', 'endTurn', 'payDebt', 'pass']) : pick(types);
        const owned = PROPERTIES.filter((s) => game.props[s.id].owner === player.id).map((s) => s.id);
        const action = {
          type,
          amount: (game.pending?.bid ?? 0) + 1 + Math.floor(rng() * 50),
          square: owned.length ? pick(owned) : 1,
          to: pick(r.active(game)).id,
          give: { money: Math.floor(rng() * 50), props: owned.slice(0, 1) },
          get: { money: 0, props: [] },
          tradeId: game.trades[0]?.id,
        };
        let actor = rng() < 0.6 ? r.current(game).id : player.id;
        if (game.debts.length && rng() < 0.5) actor = game.debts[0].from;
        try {
          game = r.act(game, actor, action, rng);
        } catch (e) {
          // Las jugadas no permitidas se rechazan con un mensaje, nunca con un fallo interno.
          expect(e.constructor).toBe(Error);
          continue;
        }
        expect(game.players.every((p) => Number.isInteger(p.money) && p.money >= 0)).toBe(true);
        expect(r.current(game).out && !game.winner).toBe(false);
        for (const prop of Object.values(game.props)) {
          expect(prop.houses >= 0 && prop.houses <= 5).toBe(true);
          if (prop.owner) expect(r.playerOf(game, prop.owner).out).toBe(false);
        }
      }
      if (game.winner) finished += 1;
    }
    expect(finished).toBeGreaterThan(0);
  }, 60000);
});
