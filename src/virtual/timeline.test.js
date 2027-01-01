import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../game/config.js';
import { act, createVirtualGame } from './rules.js';
import * as t from './timeline.js';

describe('secuencia de una jugada', () => {
  it('muestra dados, luego ficha y al final el cobro', () => {
    const before = createVirtualGame(DEFAULT_CONFIG, ['Ana', 'Luis'], () => 0.5);
    before.props[3].owner = 'p2';
    let i = 0;
    const after = act(before, 'p1', { type: 'roll' }, () => [0, 0.2][i++]); // 1 y 2

    let stage = t.receive(t.init(before), after);
    const seen = [];
    while (stage.queue.length) {
      const type = stage.queue[0].type;
      seen.push(`${type}:${stage.pos.p1}:${stage.money.p1}:${stage.step ?? ''}`);
      stage = t.advance(stage, after);
    }
    expect(seen).toEqual([
      'roll:0:1500:',
      'roll:0:1500:result',
      'move:0:1500:',
      'move:1:1500:',
      'move:2:1500:',
      'move:3:1500:',
      'money:3:1500:',
    ]);
    expect(stage.settled).toBe(after);
    expect(stage.money.p1).toBe(after.players[0].money);
  });

  it('lo que no mueve fichas se aplica de inmediato', () => {
    const before = createVirtualGame(DEFAULT_CONFIG, ['Ana', 'Luis'], () => 0.5);
    before.props[1].owner = 'p1';
    const after = act(before, 'p1', { type: 'mortgage', square: 1 });
    const stage = t.receive(t.init(before), after);
    expect(stage.queue).toEqual([]);
    expect(stage.money.p1).toBe(1530);
  });
});
