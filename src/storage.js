// Datos temporales: la partida vive solo en este navegador y vence sola.
const GAME_KEY = 'banca:partida';
const LAYOUT_KEY = 'banca:botones';
const TTL = 24 * 60 * 60 * 1000;

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sin almacenamiento (modo privado): la partida sigue en memoria.
  }
}

export function loadGame() {
  const game = read(GAME_KEY);
  if (game && Date.now() - game.updatedAt < TTL) return game;
  write(GAME_KEY, null);
  return null;
}

export const saveGame = (game) => write(GAME_KEY, game);
export const loadLayout = () => read(LAYOUT_KEY);
export const saveLayout = (layout) => write(LAYOUT_KEY, layout);

// Vista del tablero preferida en el celular.
const VIEW_KEY = 'banca:vista';
export const loadView = () => (read(VIEW_KEY) === 'paged' ? 'paged' : 'snake');
export const saveView = (view) => write(VIEW_KEY, view);

// Animaciones: si no se ha elegido, se respeta el ajuste del equipo.
const MOTION_KEY = 'banca:animaciones';
export const loadMotion = () => read(MOTION_KEY) ?? !matchMedia('(prefers-reduced-motion: reduce)').matches;
export const saveMotion = (on) => write(MOTION_KEY, on);

// Identificación de este celular en una partida en línea.
const SESSION_KEY = 'banca:sala';
export const loadSession = () => read(SESSION_KEY);
export const saveSession = (session) => write(SESSION_KEY, session);
