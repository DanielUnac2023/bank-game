// Única puerta para cambiar una partida: aquí se decide quién puede hacer qué.
// La usan el modo de un dispositivo y el servidor de multiconexión.
import { BANK, BUILDINGS, GROUPS } from './config.js';
import * as engine from './engine.js';

export const MAX_AMOUNT = 10_000_000;
const BANKER_ONLY = ['salary', 'incomeTax', 'luxuryTax', 'bankPay', 'bankCharge', 'sell', 'undo'];

function checkPlayer(game, id) {
  if (!game.players.some((p) => p.id === id)) throw new Error('Ese jugador no existe.');
  return id;
}

function checkAmount(amount) {
  if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    throw new Error('El monto debe ser un número entero mayor que cero.');
  }
  return amount;
}

function checkBuilding({ groupId, building }) {
  if (!GROUPS.some((g) => g.id === groupId) || !Object.hasOwn(BUILDINGS, building)) {
    throw new Error('Construcción no válida.');
  }
  return [groupId, building];
}

// actorId es quien actúa como jugador; isBanker, si además maneja el banco.
export function applyAction(game, { actorId, isBanker }, action, now = Date.now()) {
  const type = action?.type;
  if (BANKER_ONLY.includes(type) && !isBanker) {
    throw new Error('Solo el banquero puede hacer eso.');
  }
  const { config } = game;
  const bankPays = (amount, label) =>
    engine.transfer(game, BANK, checkPlayer(game, action.playerId), amount, label, now);
  const bankCharges = (amount, label) =>
    engine.transfer(game, checkPlayer(game, action.playerId), BANK, amount, label, now);
  const self = () => checkPlayer(game, actorId);

  switch (type) {
    case 'pay': {
      const to = action.to === BANK ? BANK : checkPlayer(game, action.to);
      const label = to === BANK ? 'Pago al banco' : 'Pago';
      return engine.transfer(game, self(), to, checkAmount(action.amount), label, now);
    }
    case 'jail':
      return engine.transfer(game, self(), BANK, config.jailFine, 'Salida de la cárcel', now);
    case 'buy':
      return engine.buyBuilding(game, self(), ...checkBuilding(action), now);
    case 'collect':
      return engine.collectFromAll(game, self(), checkAmount(action.amount), now);
    case 'payAll':
      return engine.payAll(game, self(), checkAmount(action.amount), now);
    case 'payDebt': {
      const debt = engine.getDebts(game).find((d) => d.id === action.debtId);
      if (debt && !isBanker && debt.from !== actorId) {
        throw new Error('Esa deuda no es tuya.');
      }
      return engine.payDebt(game, action.debtId, now);
    }
    case 'salary':
      return bankPays(config.salary, 'Paso por salida');
    case 'incomeTax':
      return bankCharges(config.incomeTax, 'Impuesto sobre la renta');
    case 'luxuryTax':
      return bankCharges(config.luxuryTax, 'Impuesto de lujo');
    case 'bankPay':
      return bankPays(checkAmount(action.amount), 'Pago del banco');
    case 'bankCharge':
      return bankCharges(checkAmount(action.amount), 'Cobro del banco');
    case 'sell':
      return engine.sellBuilding(game, checkPlayer(game, action.playerId), ...checkBuilding(action), now);
    case 'undo':
      return engine.undo(game, action.entryId, now);
    default:
      throw new Error('Acción desconocida.');
  }
}

// Reconstruye la configuración recibida dejando solo números enteros válidos.
export function cleanConfig(input, defaults) {
  if (typeof defaults === 'number') {
    return checkAmount(input);
  }
  return Object.fromEntries(
    Object.keys(defaults).map((key) => [key, cleanConfig(input?.[key], defaults[key])]),
  );
}
