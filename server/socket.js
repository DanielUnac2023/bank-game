import { networkInterfaces } from 'node:os';
import { Server } from 'socket.io';

// Direcciones de este computador en la red local, para armar el QR.
function lanAddresses() {
  return Object.values(networkInterfaces())
    .flat()
    .filter((i) => i.family === 'IPv4' && !i.internal)
    .map((i) => i.address);
}

export function attachSockets(httpServer, store) {
  const io = new Server(httpServer, { maxHttpBufferSize: 1e4, serveClient: false });

  const socketsIn = (code) =>
    [...io.sockets.sockets.values()].filter((s) => s.data.code === code);

  // A cada quien su vista de la sala.
  function broadcast(code) {
    const sockets = socketsIn(code);
    const connected = new Set(sockets.map((s) => s.data.token));
    for (const socket of sockets) {
      try {
        socket.emit('state', store.view(code, socket.data.token, connected));
      } catch (e) {
        socket.data = {};
        socket.emit('gone', e.message);
      }
    }
  }

  function enter(socket, code, token) {
    const previous = socket.data.code;
    socket.data = { code, token };
    if (previous && previous !== code) broadcast(previous);
    broadcast(code);
  }

  io.on('connection', (socket) => {
    const on = (event, handler) =>
      socket.on(event, (payload, reply) => {
        if (typeof reply !== 'function') return;
        try {
          reply({ ok: true, ...handler(payload ?? {}) });
        } catch (e) {
          reply({ ok: false, error: e.message });
        }
      });
    const mine = () => [socket.data.code, socket.data.token];

    on('create', ({ name, config, mode }) => {
      const session = store.create(name, config, mode);
      enter(socket, session.code, session.token);
      return session;
    });
    on('join', ({ code, name }) => {
      const session = store.join(code, name);
      enter(socket, session.code, session.token);
      return session;
    });
    on('resume', ({ code, token }) => {
      const { room } = store.member(code, token);
      enter(socket, room.code, token);
    });
    on('start', () => {
      store.start(...mine());
      broadcast(socket.data.code);
    });
    on('remove', ({ index }) => {
      store.remove(...mine(), index);
      broadcast(socket.data.code);
    });
    on('action', ({ action }) => {
      const connected = new Set(socketsIn(socket.data.code).map((s) => s.data.token));
      const entry = store.act(...mine(), action, connected);
      broadcast(socket.data.code);
      return { label: entry?.label };
    });
    on('rejoin', ({ index }) => ({ token: store.rejoinToken(...mine(), index) }));
    on('lan', () => ({ addresses: lanAddresses() }));
    on('finish', () => {
      const { code } = socket.data;
      const game = store.finish(...mine());
      for (const other of socketsIn(code)) {
        other.data = {};
        other.emit('finished', game);
      }
    });

    socket.on('disconnect', () => {
      if (socket.data.code) broadcast(socket.data.code);
    });
  });

  const timer = setInterval(() => store.sweep(), 10 * 60 * 1000);
  timer.unref();
  httpServer.on('close', () => clearInterval(timer));
  return io;
}
