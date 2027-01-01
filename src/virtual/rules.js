// Reglas de la partida virtual. act() recibe el estado y devuelve uno nuevo;
// el azar (rng) lo pone el servidor, así ningún celular decide los dados.
import { BANK } from '../game/config.js';
import { COLORS, DECKS, HOTEL_SUPPLY, HOUSE_SUPPLY, inGroup, JAIL, PROPERTIES, SQUARES } from './board.js';

export const TOKENS = ['🦜', '🐢', '🦋', '🐸', '🦥', '🐬'];
export const MAX_PLAYERS = TOKENS.length;
const LOG_SIZE = 150;
const RENT_FACTORS = [5, 15, 40, 55, 70]; // 1 a 4 casas y hotel

export const nameOf = (game, id) =>
  id === BANK ? 'Banco' : (game.players.find((p) => p.id === id)?.name ?? '?');
export const playerOf = (game, id) => game.players.find((p) => p.id === id);
export const active = (game) => game.players.filter((p) => !p.out);
export const current = (game) => game.players[game.turn];

export function phaseOf(game) {
  if (game.winner) return 'over';
  if (game.debts.length) return 'debt';
  if (game.pending) return game.pending.type;
  return game.rolled ? 'end' : 'roll';
}

function shuffle(length, rng) {
  const list = [...Array(length).keys()];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function createVirtualGame(config, names, rng = Math.random) {
  return {
    config,
    players: names.map((name, i) => ({
      id: `p${i + 1}`,
      name,
      token: TOKENS[i],
      pos: 0,
      money: config.initialMoney,
      inJail: false,
      jailTurns: 0,
      passes: 0,
      out: false,
    })),
    props: Object.fromEntries(PROPERTIES.map((s) => [s.id, { owner: null, houses: 0, mortgaged: false }])),
    turn: 0,
    rolled: false,
    doubles: 0,
    dice: null,
    pending: null,
    debts: [],
    trades: [],
    decks: Object.fromEntries(Object.entries(DECKS).map(([id, cards]) => [id, shuffle(cards.length, rng)])),
    events: [],
    seq: 0,
    winner: null,
  };
}

function log(game, type, text, data = {}) {
  game.seq += 1;
  game.events.push({ seq: game.seq, type, text, ...data });
  if (game.events.length > LOG_SIZE) game.events.splice(0, game.events.length - LOG_SIZE);
}

function fail(message) {
  throw new Error(message);
}

/* ---------- dinero ---------- */

function move$(game, from, to, amount, reason) {
  if (from !== BANK) playerOf(game, from).money -= amount;
  if (to !== BANK) playerOf(game, to).money += amount;
  log(game, 'money', `${nameOf(game, from)} → ${nameOf(game, to)}: $${amount} (${reason})`, {
    from,
    to,
    amount,
  });
}

// Cobra; si no alcanza queda una deuda que hay que resolver antes de seguir.
function charge(game, from, to, amount, reason) {
  if (playerOf(game, from).money >= amount) move$(game, from, to, amount, reason);
  else {
    game.debts.push({ from, to, amount, reason });
    log(game, 'info', `${nameOf(game, from)} no tiene $${amount} (${reason}). Debe conseguirlos.`);
  }
}

/* ---------- propiedades ---------- */

export const ownsGroup = (game, playerId, group) =>
  inGroup(group).every((s) => game.props[s.id].owner === playerId);

// Arriendo base, con todo el color, de 1 a 4 casas y con hotel.
export function rentTable(price) {
  const base = Math.round(price * 0.08);
  return [base, base * 2, ...RENT_FACTORS.map((f) => base * f)];
}

export function rentOf(game, squareId, diceTotal = 7) {
  const square = SQUARES[squareId];
  const { owner, houses, mortgaged } = game.props[squareId];
  if (!owner || mortgaged) return 0;
  const owned = (type) => PROPERTIES.filter((s) => s.type === type && game.props[s.id].owner === owner).length;
  if (square.type === 'transport') return 25 * 2 ** (owned('transport') - 1);
  if (square.type === 'service') return diceTotal * (owned('service') > 1 ? 10 : 4);
  const table = rentTable(square.price);
  if (houses) return table[houses + 1];
  return table[ownsGroup(game, owner, square.group) ? 1 : 0];
}

export const mortgageValue = (squareId) => SQUARES[squareId].price / 2;
export const unmortgageCost = (squareId) => Math.ceil(mortgageValue(squareId) * 1.1);

const hasBuildings = (game, group) =>
  group !== undefined && inGroup(group).some((s) => game.props[s.id].houses > 0);

// El banco tiene un número limitado de casas y hoteles.
export function supply(game) {
  const levels = Object.values(game.props).map((p) => p.houses);
  return {
    houses: HOUSE_SUPPLY - levels.filter((n) => n < 5).reduce((a, b) => a + b, 0),
    hotels: HOTEL_SUPPLY - levels.filter((n) => n === 5).length,
  };
}

export function buildCost(game, squareId) {
  const tier = COLORS[SQUARES[squareId].group].tier;
  return game.config.prices[tier][game.props[squareId].houses === 4 ? 'hotel' : 'house'].buy;
}

export function sellValue(game, squareId, houses = game.props[squareId].houses) {
  const tier = COLORS[SQUARES[squareId].group].tier;
  return game.config.prices[tier][houses === 5 ? 'hotel' : 'house'].sell;
}

// Cada función devuelve null si se puede, o el motivo por el que no.
export function whyNot(game, playerId, kind, squareId) {
  const square = SQUARES[squareId];
  const prop = game.props[squareId];
  if (!prop || prop.owner !== playerId) return 'Esa propiedad no es tuya.';
  if (game.pending?.type === 'auction') return 'Espera a que termine la subasta.';
  const money = playerOf(game, playerId).money;
  if (kind === 'mortgage') {
    if (prop.mortgaged) return 'Ya está hipotecada.';
    return hasBuildings(game, square.group) ? 'Primero vende las casas de ese color.' : null;
  }
  if (kind === 'unmortgage') {
    if (!prop.mortgaged) return 'No está hipotecada.';
    return money < unmortgageCost(squareId) ? 'No te alcanza.' : null;
  }
  if (square.type !== 'city') return 'Ahí no se construye.';
  const levels = inGroup(square.group).map((s) => game.props[s.id].houses);
  if (kind === 'build') {
    if (!ownsGroup(game, playerId, square.group)) return 'Necesitas todo el color.';
    if (inGroup(square.group).some((s) => game.props[s.id].mortgaged)) return 'Hay hipotecas en ese color.';
    if (prop.houses >= 5) return 'Ya tiene hotel.';
    if (prop.houses > Math.min(...levels)) return 'Construye parejo en todo el color.';
    if (prop.houses === 4 && !supply(game).hotels) return 'El banco no tiene hoteles.';
    if (prop.houses < 4 && !supply(game).houses) return 'El banco no tiene casas.';
    return money < buildCost(game, squareId) ? 'No te alcanza.' : null;
  }
  if (!prop.houses) return 'No tiene construcciones.';
  return prop.houses < Math.max(...levels) ? 'Vende parejo en todo el color.' : null;
}

function manage(game, playerId, kind, squareId) {
  const reason = whyNot(game, playerId, kind, squareId);
  if (reason) fail(reason);
  const prop = game.props[squareId];
  const { name } = SQUARES[squareId];
  if (kind === 'build') {
    const cost = buildCost(game, squareId);
    prop.houses += 1;
    move$(game, playerId, BANK, cost, `${prop.houses === 5 ? 'hotel' : 'casa'} en ${name}`);
  } else if (kind === 'sell') {
    let value = sellValue(game, squareId);
    // Al vender un hotel sin 4 casas disponibles, también se venden las que faltan.
    const left = prop.houses === 5 ? Math.min(4, supply(game).houses) : prop.houses - 1;
    if (prop.houses === 5) value += (4 - left) * sellValue(game, squareId, 4);
    prop.houses = left;
    move$(game, BANK, playerId, value, `venta en ${name}`);
  } else if (kind === 'mortgage') {
    prop.mortgaged = true;
    move$(game, BANK, playerId, mortgageValue(squareId), `hipoteca de ${name}`);
  } else {
    prop.mortgaged = false;
    move$(game, playerId, BANK, unmortgageCost(squareId), `levantar hipoteca de ${name}`);
  }
}

/* ---------- movimiento ---------- */

function goToJail(game, player) {
  log(game, 'move', `${player.name} va a la cárcel.`, {
    playerId: player.id,
    from: player.pos,
    to: JAIL,
    direct: true,
  });
  Object.assign(player, { pos: JAIL, inJail: true, jailTurns: 0 });
  game.rolled = true;
}

function moveTo(game, player, to, { direct = false, salary = true, diceTotal } = {}) {
  const from = player.pos;
  player.pos = to;
  log(game, 'move', `${player.name} llega a ${SQUARES[to].name}.`, { playerId: player.id, from, to, direct });
  if (salary && to < from) move$(game, BANK, player.id, game.config.salary, 'paso por salida');
  land(game, player, diceTotal);
}

function land(game, player, diceTotal) {
  const square = SQUARES[player.pos];
  if (square.price) {
    const { owner, mortgaged } = game.props[square.id];
    if (!owner) game.pending = { type: 'buy', square: square.id };
    else if (owner !== player.id && !mortgaged) {
      charge(game, player.id, owner, rentOf(game, square.id, diceTotal), `arriendo de ${square.name}`);
    }
  } else if (square.type === 'tax') {
    charge(game, player.id, BANK, game.config[square.key], square.name);
  } else if (square.type === 'gojail') {
    goToJail(game, player);
  } else if (square.type === 'card') {
    drawCard(game, player, diceTotal);
  }
}

function drawCard(game, player, diceTotal) {
  const { deck, name } = SQUARES[player.pos];
  const index = game.decks[deck].shift();
  game.decks[deck].push(index);
  const card = DECKS[deck][index];
  log(game, 'card', card.text, { playerId: player.id, title: name });
  const others = active(game).filter((p) => p.id !== player.id);
  if (card.money > 0) move$(game, BANK, player.id, card.money, name);
  if (card.money < 0) charge(game, player.id, BANK, -card.money, name);
  if (card.fromEach) others.forEach((p) => charge(game, p.id, player.id, card.fromEach, name));
  if (card.toEach) others.forEach((p) => charge(game, player.id, p.id, card.toEach, name));
  if (card.pass) player.passes += 1;
  if (card.jail) goToJail(game, player);
  if (card.goTo !== undefined) moveTo(game, player, card.goTo, { diceTotal });
  if (card.back) {
    const to = (player.pos - card.back + SQUARES.length) % SQUARES.length;
    moveTo(game, player, to, { direct: true, salary: false, diceTotal });
  }
  if (card.nextTransport) {
    let to = player.pos;
    do to = (to + 1) % SQUARES.length;
    while (SQUARES[to].type !== 'transport');
    moveTo(game, player, to, { diceTotal });
  }
  if (card.repairs) {
    const [perHouse, perHotel] = card.repairs;
    const total = PROPERTIES.reduce((sum, s) => {
      const { owner, houses } = game.props[s.id];
      if (owner !== player.id) return sum;
      return sum + (houses === 5 ? perHotel : houses * perHouse);
    }, 0);
    if (total) charge(game, player.id, BANK, total, 'reparaciones');
  }
}

function roll(game, player, rng) {
  const dice = [1, 2].map(() => 1 + Math.floor(rng() * 6));
  const total = dice[0] + dice[1];
  const double = dice[0] === dice[1];
  game.dice = dice;
  game.rolled = true;
  log(game, 'roll', `${player.name} sacó ${dice[0]} y ${dice[1]}.`, { playerId: player.id, dice });

  if (player.inJail) {
    if (!double) {
      player.jailTurns += 1;
      if (player.jailTurns < 3) return;
      charge(game, player.id, BANK, game.config.jailFine, 'salida de la cárcel');
    }
    player.inJail = false;
  } else if (double) {
    game.doubles += 1;
    if (game.doubles === 3) {
      goToJail(game, player);
      return;
    }
    game.rolled = false;
  }
  moveTo(game, player, (player.pos + total) % SQUARES.length, { diceTotal: total });
  if (player.inJail) game.rolled = true;
}

function nextTurn(game) {
  do game.turn = (game.turn + 1) % game.players.length;
  while (current(game).out);
  Object.assign(game, { rolled: false, doubles: 0, pending: null });
  log(game, 'turn', `Turno de ${current(game).name}.`, { playerId: current(game).id });
}

/* ---------- compra, subasta y quiebra ---------- */

function award(game, squareId, playerId, price) {
  move$(game, playerId, BANK, price, `compra de ${SQUARES[squareId].name}`);
  game.props[squareId].owner = playerId;
  game.pending = null;
  log(game, 'buy', `${nameOf(game, playerId)} compró ${SQUARES[squareId].name}.`, {
    playerId,
    square: squareId,
  });
}

// Quien recibe una propiedad hipotecada paga el 10 % de interés.
function mortgageInterest(game, playerId, squareIds) {
  for (const id of squareIds) {
    if (!game.props[id].mortgaged) continue;
    charge(game, playerId, BANK, Math.ceil(mortgageValue(id) * 0.1), `interés de ${SQUARES[id].name}`);
  }
}

function settleAuction(game) {
  const auction = game.pending;
  if (auction?.type !== 'auction') return;
  const waiting = active(game).filter((p) => p.id !== auction.leader && !auction.passed.includes(p.id));
  if (waiting.length) return;
  if (auction.leader) award(game, auction.square, auction.leader, auction.bid);
  else {
    game.pending = null;
    log(game, 'info', `Nadie quiso ${SQUARES[auction.square].name}.`);
  }
}

function leave(game, player) {
  const creditor = game.debts.find((d) => d.from === player.id)?.to ?? BANK;
  const heir = creditor !== BANK && !playerOf(game, creditor).out ? creditor : BANK;
  const wasTurn = current(game).id === player.id;
  const inherited = [];

  for (const square of PROPERTIES) {
    const prop = game.props[square.id];
    if (prop.owner !== player.id) continue;
    while (prop.houses) {
      player.money += sellValue(game, square.id);
      prop.houses -= 1;
    }
    prop.owner = heir === BANK ? null : heir;
    if (heir === BANK) prop.mortgaged = false;
    else inherited.push(square.id);
  }
  if (player.money > 0) move$(game, player.id, heir, player.money, 'quiebra');
  if (heir !== BANK) playerOf(game, heir).passes += player.passes;
  Object.assign(player, { out: true, money: 0, passes: 0, inJail: false });
  log(game, 'info', `${player.name} salió de la partida.`, { playerId: player.id });

  game.debts = game.debts.filter((d) => d.from !== player.id && d.to !== player.id);
  game.trades = game.trades.filter((t) => t.from !== player.id && t.to !== player.id);
  if (heir !== BANK) mortgageInterest(game, heir, inherited);
  if (game.pending?.type === 'auction') {
    if (game.pending.leader === player.id) Object.assign(game.pending, { leader: null, bid: 0, passed: [] });
  }
  const left = active(game);
  if (left.length === 1) {
    game.winner = left[0].id;
    Object.assign(game, { pending: null, debts: [], trades: [] });
    log(game, 'win', `¡${left[0].name} ganó la partida!`, { playerId: left[0].id });
    return;
  }
  if (wasTurn) nextTurn(game);
  else settleAuction(game);
}

/* ---------- negociación ---------- */

function cleanSide(side) {
  const money = side?.money ?? 0;
  const props = side?.props ?? [];
  if (!Number.isInteger(money) || money < 0) fail('El monto de la oferta no es válido.');
  if (!Array.isArray(props) || new Set(props).size !== props.length || props.length > PROPERTIES.length) {
    fail('Las propiedades de la oferta no son válidas.');
  }
  return { money, props: [...props] };
}

function checkSide(game, playerId, { money, props }) {
  if (playerOf(game, playerId).money < money) fail(`A ${nameOf(game, playerId)} no le alcanza.`);
  for (const id of props) {
    if (game.props[id]?.owner !== playerId) fail('Una de las propiedades ya cambió de dueño.');
    if (hasBuildings(game, SQUARES[id].group)) fail('No se negocian colores con construcciones.');
  }
}

function offer(game, from, { to, give, get }) {
  const other = playerOf(game, to);
  if (!other || other.out || to === from) fail('Elige a otro jugador.');
  const trade = { id: game.seq + 1, from, to, give: cleanSide(give), get: cleanSide(get) };
  if (![trade.give, trade.get].some((s) => s.money || s.props.length)) fail('La oferta está vacía.');
  checkSide(game, from, trade.give);
  checkSide(game, to, trade.get);
  game.trades = [...game.trades.filter((t) => t.from !== from), trade];
  log(game, 'info', `${nameOf(game, from)} le hizo una oferta a ${other.name}.`);
}

function accept(game, playerId, tradeId) {
  const trade = game.trades.find((t) => t.id === tradeId);
  if (!trade || trade.to !== playerId) fail('Esa oferta ya no está disponible.');
  checkSide(game, trade.from, trade.give);
  checkSide(game, trade.to, trade.get);
  game.trades = game.trades.filter((t) => t !== trade);
  for (const id of trade.give.props) game.props[id].owner = trade.to;
  for (const id of trade.get.props) game.props[id].owner = trade.from;
  if (trade.give.money) move$(game, trade.from, trade.to, trade.give.money, 'negocio');
  if (trade.get.money) move$(game, trade.to, trade.from, trade.get.money, 'negocio');
  mortgageInterest(game, trade.to, trade.give.props);
  mortgageInterest(game, trade.from, trade.get.props);
  log(game, 'buy', `${nameOf(game, trade.from)} y ${nameOf(game, trade.to)} cerraron un negocio.`);
}

/* ---------- puerta de entrada ---------- */

const TURN_ACTIONS = ['roll', 'buy', 'decline', 'endTurn', 'payFine', 'useCard'];

export function act(state, playerId, action, rng = Math.random) {
  const game = structuredClone(state);
  const type = action?.type;
  const player = playerOf(game, playerId);
  if (!player || player.out) fail('Ya no estás jugando.');
  if (game.winner) fail('La partida ya terminó.');
  if (TURN_ACTIONS.includes(type) && current(game).id !== playerId) fail('No es tu turno.');
  const phase = phaseOf(game);
  const need = (expected) => phase === expected || fail('Eso no se puede hacer en este momento.');

  switch (type) {
    case 'roll':
      need('roll');
      roll(game, player, rng);
      break;
    case 'buy': {
      need('buy');
      const { square } = game.pending;
      if (player.money < SQUARES[square].price) fail('No te alcanza. Hipoteca algo o déjala en subasta.');
      award(game, square, playerId, SQUARES[square].price);
      break;
    }
    case 'decline':
      need('buy');
      log(game, 'info', `${SQUARES[game.pending.square].name} sale a subasta.`);
      game.pending = { type: 'auction', square: game.pending.square, bid: 0, leader: null, passed: [] };
      break;
    case 'bid': {
      need('auction');
      const auction = game.pending;
      const { amount } = action;
      if (auction.passed.includes(playerId)) fail('Ya te retiraste de esta subasta.');
      if (!Number.isInteger(amount) || amount <= auction.bid) fail('Ofrece más que la oferta actual.');
      if (amount > player.money) fail('No te alcanza.');
      Object.assign(auction, { bid: amount, leader: playerId });
      log(game, 'info', `${player.name} ofrece $${amount}.`);
      settleAuction(game);
      break;
    }
    case 'pass':
      need('auction');
      if (game.pending.leader === playerId) fail('Vas ganando la subasta.');
      if (!game.pending.passed.includes(playerId)) game.pending.passed.push(playerId);
      settleAuction(game);
      break;
    case 'endTurn':
      need('end');
      nextTurn(game);
      break;
    case 'payFine':
    case 'useCard':
      need('roll');
      if (!player.inJail) fail('No estás en la cárcel.');
      if (type === 'useCard') {
        if (!player.passes) fail('No tienes salvoconducto.');
        player.passes -= 1;
        log(game, 'info', `${player.name} usó un salvoconducto.`);
      } else {
        if (player.money < game.config.jailFine) fail('No te alcanza.');
        move$(game, playerId, BANK, game.config.jailFine, 'salida de la cárcel');
      }
      player.inJail = false;
      break;
    case 'payDebt': {
      const debt = game.debts.find((d) => d.from === playerId);
      if (!debt) fail('No tienes deudas.');
      if (player.money < debt.amount) fail('Todavía no te alcanza.');
      move$(game, playerId, debt.to, debt.amount, debt.reason);
      game.debts.splice(game.debts.indexOf(debt), 1);
      break;
    }
    case 'bankrupt':
      if (!game.debts.some((d) => d.from === playerId)) fail('Solo puedes declararte en quiebra si debes.');
      leave(game, player);
      break;
    case 'build':
    case 'sell':
    case 'mortgage':
    case 'unmortgage':
      manage(game, playerId, type, action.square);
      break;
    case 'offer':
    case 'accept':
      if (phase === 'auction') fail('Espera a que termine la subasta.');
      if (type === 'offer') offer(game, playerId, action);
      else accept(game, playerId, action.tradeId);
      break;
    case 'reject': {
      const trade = game.trades.find((t) => t.id === action.tradeId);
      if (!trade || (trade.to !== playerId && trade.from !== playerId)) fail('Esa oferta ya no está.');
      game.trades = game.trades.filter((t) => t !== trade);
      log(game, 'info', `Se canceló la oferta de ${nameOf(game, trade.from)}.`);
      break;
    }
    default:
      fail('Acción desconocida.');
  }
  return game;
}

// El anfitrión saca a quien se desconectó, para que la partida no se trabe.
export function retire(state, playerId) {
  const game = structuredClone(state);
  const player = playerOf(game, playerId);
  if (!player || player.out || game.winner) fail('No se puede retirar a ese jugador.');
  game.debts = game.debts.filter((d) => d.from !== playerId);
  leave(game, player);
  return game;
}

export function netWorth(game, playerId) {
  return PROPERTIES.reduce((sum, square) => {
    const { owner, houses, mortgaged } = game.props[square.id];
    if (owner !== playerId) return sum;
    let value = mortgaged ? mortgageValue(square.id) : square.price;
    for (let level = houses; level > 0; level--) value += sellValue(game, square.id, level);
    return sum + value;
  }, playerOf(game, playerId).money);
}
