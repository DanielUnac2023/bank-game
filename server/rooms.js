// Salas temporales. Cada jugador se identifica con un token secreto: el servidor
// deduce quién es a partir de él y nunca confía en un id enviado por el celular.
import { randomBytes, randomInt } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { applyAction, cleanConfig } from '../src/game/actions.js';
import { DEFAULT_CONFIG } from '../src/game/config.js';
import { createGame } from '../src/game/engine.js';
import { act as playVirtual, createVirtualGame, MAX_PLAYERS as MAX_TOKENS, retire } from '../src/virtual/rules.js';

export const TTL = 24 * 60 * 60 * 1000;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 8;
const MAX_ROOMS = 200;

export function createStore({ file = null, now = Date.now } = {}) {
  const rooms = new Map();
  if (file && existsSync(file)) {
    try {
      for (const room of JSON.parse(readFileSync(file, 'utf8'))) rooms.set(room.code, room);
    } catch {
      console.warn('No se pudieron leer las partidas guardadas; se empieza de cero.');
    }
  }

  function save() {
    if (!file) return;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.tmp`, JSON.stringify([...rooms.values()]));
    renameSync(`${file}.tmp`, file);
  }

  function sweep() {
    let removed = false;
    for (const room of rooms.values()) {
      if (now() - room.updatedAt >= TTL) removed = rooms.delete(room.code) || removed;
    }
    if (removed) save();
  }

  function touch(room) {
    room.updatedAt = now();
    save();
  }

  function get(code) {
    sweep();
    const room = rooms.get(String(code ?? '').toUpperCase());
    if (!room) throw new Error('Esa partida no existe o ya terminó.');
    return room;
  }

  function member(code, token) {
    const room = get(code);
    const index = room.players.findIndex((p) => p.token === token);
    if (index < 0) throw new Error('No haces parte de esta partida.');
    return { room, index, isHost: index === 0 };
  }

  function host(code, token) {
    const found = member(code, token);
    if (!found.isHost) throw new Error('Solo el anfitrión puede hacer eso.');
    return found.room;
  }

  function newPlayer(room, name) {
    const clean = typeof name === 'string' ? name.trim().slice(0, 14) : '';
    if (!clean) throw new Error('Escribe tu nombre.');
    if (room.players.some((p) => p.name.toLowerCase() === clean.toLowerCase())) {
      throw new Error('Ya hay alguien con ese nombre.');
    }
    const player = { name: clean, token: randomBytes(18).toString('base64url') };
    room.players.push(player);
    return player;
  }

  return {
    sweep,
    member,

    // mode: 'money' lleva solo la plata; 'virtual' juega con tablero.
    create(name, config, mode = 'money') {
      sweep();
      if (rooms.size >= MAX_ROOMS) throw new Error('Hay demasiadas partidas abiertas.');
      let code;
      do {
        code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
      } while (rooms.has(code));
      if (mode !== 'money' && mode !== 'virtual') throw new Error('Tipo de partida no válido.');
      const room = { code, mode, config: cleanConfig(config, DEFAULT_CONFIG), players: [], game: null };
      const { token } = newPlayer(room, name);
      rooms.set(code, room);
      touch(room);
      return { code, token };
    },

    join(code, name) {
      const room = get(code);
      if (room.game) throw new Error('La partida ya empezó. Pide al anfitrión tu QR de reconexión.');
      const max = room.mode === 'virtual' ? MAX_TOKENS : MAX_PLAYERS;
      if (room.players.length >= max) throw new Error('La partida está llena.');
      const { token } = newPlayer(room, name);
      touch(room);
      return { code: room.code, token };
    },

    // Quitar a alguien solo se puede antes de empezar.
    remove(code, token, index) {
      const room = host(code, token);
      if (room.game || !Number.isInteger(index) || index < 1 || index >= room.players.length) {
        throw new Error('No se puede quitar a ese jugador.');
      }
      room.players.splice(index, 1);
      touch(room);
    },

    start(code, token) {
      const room = host(code, token);
      if (room.game) throw new Error('La partida ya empezó.');
      if (room.players.length < 2) throw new Error('Se necesitan al menos 2 jugadores.');
      const names = room.players.map((p) => p.name);
      room.game =
        room.mode === 'virtual' ? createVirtualGame(room.config, names) : createGame(room.config, names, now());
      touch(room);
    },

    act(code, token, action, connected = new Set()) {
      const { room, index, isHost } = member(code, token);
      if (!room.game) throw new Error('La partida todavía no empieza.');
      const playerId = room.game.players[index].id;
      if (room.mode === 'virtual') {
        if (action?.type === 'retire') {
          if (!isHost) throw new Error('Solo el anfitrión puede hacer eso.');
          const target = room.game.players.findIndex((p) => p.id === action.playerId);
          if (target < 1 || connected.has(room.players[target].token)) {
            throw new Error('Solo se puede retirar a quien está sin conexión.');
          }
          room.game = retire(room.game, action.playerId);
        } else {
          room.game = playVirtual(room.game, playerId, action);
        }
        touch(room);
        return null;
      }
      const actor = { actorId: playerId, isBanker: isHost };
      room.game = applyAction(room.game, actor, action, now());
      touch(room);
      return room.game.entries.at(-1);
    },

    finish(code, token) {
      const room = host(code, token);
      rooms.delete(room.code);
      save();
      return room.game;
    },

    rejoinToken(code, token, index) {
      const player = host(code, token).players[index];
      if (!player) throw new Error('Ese jugador no existe.');
      return player.token;
    },

    // Lo que ve un jugador. Los tokens nunca salen de aquí.
    view(code, token, connected = new Set()) {
      const { room, index, isHost } = member(code, token);
      // El orden de las cartas no sale del servidor.
      const game = room.game?.decks ? { ...room.game, decks: undefined } : room.game;
      return {
        code: room.code,
        mode: room.mode ?? 'money',
        isHost,
        youIndex: index,
        you: room.game?.players[index].id ?? null,
        players: room.players.map((p) => ({ name: p.name, connected: connected.has(p.token) })),
        game,
      };
    },
  };
}
