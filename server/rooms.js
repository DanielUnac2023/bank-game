// Salas temporales. Cada jugador se identifica con un token secreto: el servidor
// deduce quién es a partir de él y nunca confía en un id enviado por el celular.
import { randomBytes, randomInt } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { applyAction, cleanConfig } from '../src/game/actions.js';
import { DEFAULT_CONFIG } from '../src/game/config.js';
import { createGame } from '../src/game/engine.js';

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

    create(name, config) {
      sweep();
      if (rooms.size >= MAX_ROOMS) throw new Error('Hay demasiadas partidas abiertas.');
      let code;
      do {
        code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
      } while (rooms.has(code));
      const room = { code, config: cleanConfig(config, DEFAULT_CONFIG), players: [], game: null };
      const { token } = newPlayer(room, name);
      rooms.set(code, room);
      touch(room);
      return { code, token };
    },

    join(code, name) {
      const room = get(code);
      if (room.game) throw new Error('La partida ya empezó. Pide al anfitrión tu QR de reconexión.');
      if (room.players.length >= MAX_PLAYERS) throw new Error('La partida está llena.');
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
      room.game = createGame(room.config, room.players.map((p) => p.name), now());
      touch(room);
    },

    act(code, token, action) {
      const { room, index, isHost } = member(code, token);
      if (!room.game) throw new Error('La partida todavía no empieza.');
      const actor = { actorId: room.game.players[index].id, isBanker: isHost };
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
      return {
        code: room.code,
        isHost,
        youIndex: index,
        you: room.game?.players[index].id ?? null,
        players: room.players.map((p) => ({ name: p.name, connected: connected.has(p.token) })),
        game: room.game,
      };
    },
  };
}
