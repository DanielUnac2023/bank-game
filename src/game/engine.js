import { BANK, BUILDINGS, GROUPS } from './config.js';

// El juego es una lista de movimientos (entries). Los saldos y las deudas se
// calculan a partir de ella, así deshacer nunca borra nada del historial.

export function createGame(config, names, now = Date.now()) {
  const players = names.map((name, i) => ({ id: `p${i + 1}`, name: name.trim() }));
  return { config, players, entries: [], nextId: 1, updatedAt: now };
}

export function nameOf(game, id) {
  if (id === BANK) return 'Banco';
  return game.players.find((p) => p.id === id)?.name ?? '?';
}

function activeEntries(entries) {
  const undone = new Set(entries.filter((e) => e.undoes).map((e) => e.undoes));
  return entries.filter((e) => !e.undoes && !undone.has(e.id));
}

export function isUndone(game, entryId) {
  return game.entries.some((e) => e.undoes === entryId);
}

export function getBalances(game) {
  const balances = Object.fromEntries(game.players.map((p) => [p.id, game.config.initialMoney]));
  for (const entry of activeEntries(game.entries)) {
    for (const { from, to, amount } of entry.movements) {
      if (from !== BANK) balances[from] -= amount;
      if (to !== BANK) balances[to] += amount;
    }
  }
  return balances;
}

export function getDebts(game) {
  const active = activeEntries(game.entries);
  const paid = new Set(active.map((e) => e.paysDebt).filter(Boolean));
  return active.flatMap((e) => e.debts ?? []).filter((d) => !paid.has(d.id));
}

// Casas y hoteles por jugador y color. Un hotel reemplaza 4 casas.
export function getBuildings(game) {
  const empty = () => Object.fromEntries(GROUPS.map((g) => [g.id, { house: 0, hotel: 0 }]));
  const result = Object.fromEntries(game.players.map((p) => [p.id, empty()]));
  for (const { building } of activeEntries(game.entries)) {
    if (!building) continue;
    const { playerId, groupId, type, delta } = building;
    result[playerId][groupId][type] += delta;
    if (type === 'hotel') result[playerId][groupId].house -= 4 * delta;
  }
  return result;
}

export function canBuild(game, playerId, groupId, type, delta) {
  const owned = getBuildings(game)[playerId][groupId];
  if (delta > 0) return type === 'house' || owned.house >= 4;
  return owned[type] > 0;
}

function addEntry(game, data, now) {
  const entry = { id: game.nextId, time: now, movements: [], ...data };
  return { ...game, entries: [...game.entries, entry], nextId: game.nextId + 1, updatedAt: now };
}

function assertAmount(amount) {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error('El monto debe ser un número entero mayor que cero.');
  }
}

function assertFunds(game, playerId, amount) {
  if (playerId !== BANK && getBalances(game)[playerId] < amount) {
    throw new Error(`A ${nameOf(game, playerId)} no le alcanza el dinero.`);
  }
}

export function transfer(game, from, to, amount, label, now = Date.now()) {
  assertAmount(amount);
  if (from === to) throw new Error('El origen y el destino son iguales.');
  assertFunds(game, from, amount);
  return addEntry(game, { label, movements: [{ from, to, amount }] }, now);
}

export function buyBuilding(game, playerId, groupId, type, now = Date.now()) {
  const group = GROUPS.find((g) => g.id === groupId);
  const amount = game.config.prices[groupId][type].buy;
  if (!canBuild(game, playerId, groupId, type, 1)) {
    throw new Error('Para un hotel se necesitan 4 casas de ese color.');
  }
  assertFunds(game, playerId, amount);
  return addEntry(
    game,
    {
      label: `Compra ${BUILDINGS[type].toLowerCase()} (${group.name})`,
      movements: [{ from: playerId, to: BANK, amount }],
      building: { playerId, groupId, type, delta: 1 },
    },
    now,
  );
}

export function sellBuilding(game, playerId, groupId, type, now = Date.now()) {
  const group = GROUPS.find((g) => g.id === groupId);
  const amount = game.config.prices[groupId][type].sell;
  if (!canBuild(game, playerId, groupId, type, -1)) {
    const what = type === 'house' ? 'casas' : 'hoteles';
    throw new Error(`${nameOf(game, playerId)} no tiene ${what} de ese color.`);
  }
  return addEntry(
    game,
    {
      label: `Venta ${BUILDINGS[type].toLowerCase()} (${group.name})`,
      movements: [{ from: BANK, to: playerId, amount }],
      building: { playerId, groupId, type, delta: -1 },
    },
    now,
  );
}

// "Todos me pagan". A quien no le alcance le queda una deuda pendiente.
export function collectFromAll(game, playerId, amount, now = Date.now()) {
  assertAmount(amount);
  const balances = getBalances(game);
  const others = game.players.filter((p) => p.id !== playerId);
  const movements = [];
  const debts = [];
  for (const p of others) {
    const move = { from: p.id, to: playerId, amount };
    if (balances[p.id] >= amount) movements.push(move);
    else debts.push({ ...move, id: `${game.nextId}-${p.id}` });
  }
  return addEntry(game, { label: `Todos me pagan (${amount} c/u)`, movements, debts, to: playerId }, now);
}

export function payAll(game, playerId, amount, now = Date.now()) {
  assertAmount(amount);
  const others = game.players.filter((p) => p.id !== playerId);
  assertFunds(game, playerId, amount * others.length);
  const movements = others.map((p) => ({ from: playerId, to: p.id, amount }));
  return addEntry(game, { label: `Le pago a todos (${amount} c/u)`, movements, from: playerId }, now);
}

export function payDebt(game, debtId, now = Date.now()) {
  const debt = getDebts(game).find((d) => d.id === debtId);
  if (!debt) throw new Error('Esa deuda ya no está pendiente.');
  const { from, to, amount } = debt;
  assertFunds(game, from, amount);
  return addEntry(game, { label: 'Pago de deuda', movements: [{ from, to, amount }], paysDebt: debtId }, now);
}

export function undo(game, entryId, now = Date.now()) {
  const target = game.entries.find((e) => e.id === entryId);
  if (!target || target.undoes || isUndone(game, entryId)) {
    throw new Error('Ese movimiento no se puede deshacer.');
  }
  const debtIds = new Set((target.debts ?? []).map((d) => d.id));
  if (activeEntries(game.entries).some((e) => debtIds.has(e.paysDebt))) {
    throw new Error('Primero deshaz el pago de la deuda de este movimiento.');
  }
  const next = addEntry(game, { label: `Se deshizo: ${target.label}`, undoes: entryId }, now);
  const short = Object.entries(getBalances(next)).find(([, value]) => value < 0);
  if (short) {
    throw new Error(`No se puede deshacer: ${nameOf(game, short[0])} quedaría en negativo.`);
  }
  const broken = Object.values(getBuildings(next)).some((groups) =>
    Object.values(groups).some((b) => b.house < 0 || b.hotel < 0),
  );
  if (broken) throw new Error('Primero deshaz el movimiento posterior de esas casas u hoteles.');
  return next;
}

export function getStats(game) {
  const balances = getBalances(game);
  const debts = getDebts(game);
  const buildings = getBuildings(game);
  const count = (id, type) => Object.values(buildings[id]).reduce((sum, b) => sum + b[type], 0);
  const stats = game.players.map((p) => ({
    ...p,
    balance: balances[p.id],
    received: 0,
    paid: 0,
    houses: count(p.id, 'house'),
    hotels: count(p.id, 'hotel'),
    owes: debts.filter((d) => d.from === p.id).reduce((sum, d) => sum + d.amount, 0),
  }));
  const byId = Object.fromEntries(stats.map((s) => [s.id, s]));
  for (const entry of activeEntries(game.entries)) {
    for (const { from, to, amount } of entry.movements) {
      if (from !== BANK) byId[from].paid += amount;
      if (to !== BANK) byId[to].received += amount;
    }
  }
  return stats.sort((a, b) => b.balance - a.balance);
}
