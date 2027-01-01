import { createServer } from 'node:http';
import { io as connect } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/game/config.js';
import { getBalances } from '../src/game/engine.js';
import { createStore, TTL } from './rooms.js';
import { attachSockets } from './socket.js';

describe('salas', () => {
  const started = () => {
    const store = createStore();
    const host = store.create('Ana', DEFAULT_CONFIG);
    const guest = store.join(host.code, 'Luis');
    store.start(host.code, host.token);
    return { store, code: host.code, host: host.token, guest: guest.token };
  };
  const balances = ({ store, code, host }) => getBalances(store.view(code, host).game);

  it('el jugador solo mueve su propia plata', () => {
    const room = started();
    room.store.act(room.code, room.guest, { type: 'pay', from: 'p1', to: 'p1', amount: 100 });
    expect(balances(room)).toEqual({ p1: 1600, p2: 1400 });
  });

  it('las acciones del banco son solo del anfitrión', () => {
    const room = started();
    for (const type of ['salary', 'incomeTax', 'bankPay', 'sell', 'undo']) {
      expect(() => room.store.act(room.code, room.guest, { type, playerId: 'p2', amount: 5 })).toThrow(
        'banquero',
      );
    }
    room.store.act(room.code, room.host, { type: 'salary', playerId: 'p2' });
    expect(balances(room).p2).toBe(1700);
    expect(() => room.store.finish(room.code, room.guest)).toThrow();
    expect(() => room.store.rejoinToken(room.code, room.guest, 0)).toThrow();
  });

  it('rechaza datos inválidos y extraños', () => {
    const { store, code, host, guest } = started();
    expect(() => store.act(code, 'otro', { type: 'jail' })).toThrow();
    expect(() => store.act(code, guest, { type: 'pay', to: 'p9', amount: 5 })).toThrow();
    expect(() => store.act(code, guest, { type: 'pay', to: 'p1', amount: '5' })).toThrow();
    expect(() => store.act(code, guest, { type: 'buy', groupId: 'x', building: 'house' })).toThrow();
    expect(() => store.act(code, host, null)).toThrow();
    expect(() => store.join(code, 'Carlos')).toThrow('empezó');
    expect(() => store.create('Ana', { ...DEFAULT_CONFIG, salary: -1 })).toThrow();
  });

  it('no expone tokens y borra la partida al terminar o vencer', () => {
    let time = 0;
    const store = createStore({ now: () => time });
    const a = store.create('Ana', DEFAULT_CONFIG);
    expect(JSON.stringify(store.view(a.code, a.token))).not.toContain(a.token);
    store.finish(a.code, a.token);
    expect(() => store.join(a.code, 'Luis')).toThrow();
    const b = store.create('Ana', DEFAULT_CONFIG);
    time += TTL;
    expect(() => store.join(b.code, 'Luis')).toThrow();
  });
});

describe('partida virtual', () => {
  const started = () => {
    const store = createStore();
    const host = store.create('Ana', DEFAULT_CONFIG, 'virtual');
    const guest = store.join(host.code, 'Luis');
    store.start(host.code, host.token);
    return { store, code: host.code, host: host.token, guest: guest.token };
  };

  it('cada quien juega solo su turno y no ve las cartas', () => {
    const { store, code, host, guest } = started();
    expect(() => store.act(code, guest, { type: 'roll' })).toThrow('turno');
    store.act(code, host, { type: 'roll' });
    const view = store.view(code, guest);
    expect(view.mode).toBe('virtual');
    expect(view.game.dice).toHaveLength(2);
    expect(view.game.decks).toBeUndefined();
  });

  it('solo el anfitrión retira, y solo a quien está desconectado', () => {
    const { store, code, host, guest } = started();
    const retire = { type: 'retire', playerId: 'p2' };
    expect(() => store.act(code, guest, retire)).toThrow('anfitrión');
    expect(() => store.act(code, host, retire, new Set([host, guest]))).toThrow('sin conexión');
    store.act(code, host, retire, new Set([host]));
    expect(store.view(code, host).game.winner).toBe('p1');
  });
});

describe('conexión', () => {
  let server;
  let url;
  let clients;

  beforeEach(async () => {
    server = createServer();
    attachSockets(server, createStore());
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${server.address().port}`;
    clients = [];
  });

  afterEach(() => {
    clients.forEach((c) => c.disconnect());
    server.closeAllConnections();
    server.close();
  });

  const client = () => {
    const socket = connect(url, { transports: ['websocket'] });
    socket.on('state', (state) => (socket.state = state));
    clients.push(socket);
    return socket;
  };
  const send = (socket, event, payload = {}) => socket.timeout(2000).emitWithAck(event, payload);
  const until = async (check) => {
    for (let i = 0; i < 200 && !check(); i++) await new Promise((r) => setTimeout(r, 10));
    expect(check()).toBeTruthy();
  };

  it('sincroniza a todos y permite reconectarse', async () => {
    const host = client();
    const guest = client();
    const { code } = await send(host, 'create', { name: 'Ana', config: DEFAULT_CONFIG });
    const session = await send(guest, 'join', { code, name: 'Luis' });
    await send(host, 'start');
    await send(guest, 'action', { action: { type: 'jail' } });
    await until(() => host.state?.game?.entries.length === 1);

    guest.disconnect();
    await until(() => host.state.players[1].connected === false);
    const back = client();
    expect((await send(back, 'resume', session)).ok).toBe(true);
    await until(() => back.state?.you === 'p2');

    const finished = new Promise((resolve) => back.on('finished', resolve));
    await send(host, 'finish');
    expect((await finished).entries).toHaveLength(1);
    expect((await send(back, 'resume', session)).ok).toBe(false);
  });
});
