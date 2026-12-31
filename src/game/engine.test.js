import { describe, expect, it } from 'vitest';
import { BANK, DEFAULT_CONFIG } from './config.js';
import * as g from './engine.js';

const newGame = (initialMoney = 1500) =>
  g.createGame({ ...DEFAULT_CONFIG, initialMoney }, ['Ana', 'Luis', 'Carlos']);

describe('reglas del dinero', () => {
  it('transfiere entre jugadores y con el banco', () => {
    let game = g.transfer(newGame(), 'p1', 'p2', 100, 'Arriendo');
    game = g.transfer(game, BANK, 'p1', 200, 'Salida');
    expect(g.getBalances(game)).toEqual({ p1: 1600, p2: 1600, p3: 1500 });
  });

  it('bloquea pagos sin fondos o con montos inválidos', () => {
    expect(() => g.transfer(newGame(50), 'p1', 'p2', 100, 'x')).toThrow();
    expect(() => g.transfer(newGame(), 'p1', 'p2', -5, 'x')).toThrow();
    expect(() => g.transfer(newGame(), 'p1', 'p2', 1.5, 'x')).toThrow();
    expect(() => g.payAll(newGame(150), 'p1', 100)).toThrow();
  });

  it('compra y vende casas al precio del grupo', () => {
    let game = g.buyBuilding(newGame(), 'p1', 'g150', 'house');
    game = g.sellBuilding(game, 'p1', 'g150', 'house');
    expect(g.getBalances(game).p1).toBe(1425);
    expect(g.getStats(game).find((s) => s.id === 'p1').houses).toBe(0);
  });

  it('crea deuda en "todos me pagan" y permite pagarla después', () => {
    let game = g.transfer(newGame(100), 'p2', BANK, 80, 'x');
    game = g.collectFromAll(game, 'p1', 50);
    expect(g.getBalances(game)).toEqual({ p1: 150, p2: 20, p3: 50 });
    const [debt] = g.getDebts(game);
    expect(debt).toMatchObject({ from: 'p2', to: 'p1', amount: 50 });
    expect(() => g.payDebt(game, debt.id)).toThrow();
    game = g.transfer(game, BANK, 'p2', 100, 'x');
    game = g.payDebt(game, debt.id);
    expect(g.getDebts(game)).toEqual([]);
    expect(g.getBalances(game).p1).toBe(200);
  });

  it('deshace sin borrar el historial', () => {
    let game = g.transfer(newGame(), 'p1', 'p2', 300, 'x');
    game = g.undo(game, 1);
    expect(game.entries).toHaveLength(2);
    expect(g.getBalances(game).p1).toBe(1500);
    expect(() => g.undo(game, 1)).toThrow();
    expect(() => g.undo(game, 2)).toThrow();
  });

  it('no deshace si alguien quedaría en negativo', () => {
    let game = g.transfer(newGame(100), BANK, 'p1', 200, 'x');
    game = g.transfer(game, 'p1', 'p2', 250, 'x');
    expect(() => g.undo(game, 1)).toThrow();
  });

  it('exige deshacer primero el pago de una deuda', () => {
    let game = g.transfer(newGame(100), 'p2', BANK, 80, 'x');
    game = g.collectFromAll(game, 'p1', 50);
    game = g.transfer(game, BANK, 'p2', 100, 'x');
    game = g.payDebt(game, g.getDebts(game)[0].id);
    expect(() => g.undo(game, 2)).toThrow();
  });

  it('exige 4 casas para un hotel y no vende lo que no hay', () => {
    let game = newGame();
    expect(() => g.sellBuilding(game, 'p1', 'g50', 'house')).toThrow();
    expect(() => g.buyBuilding(game, 'p1', 'g50', 'hotel')).toThrow();
    for (let i = 0; i < 4; i++) game = g.buyBuilding(game, 'p1', 'g50', 'house');
    game = g.buyBuilding(game, 'p1', 'g50', 'hotel');
    expect(g.getBuildings(game).p1.g50).toEqual({ house: 0, hotel: 1 });
    expect(() => g.undo(game, 1)).toThrow();
    game = g.sellBuilding(game, 'p1', 'g50', 'hotel');
    expect(g.getBuildings(game).p1.g50).toEqual({ house: 4, hotel: 0 });
  });
});
