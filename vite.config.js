import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createStore } from './server/rooms.js';
import { attachSockets } from './server/socket.js';

// En desarrollo, las partidas se atienden en el mismo puerto de Vite.
const rooms = {
  name: 'banca-salas',
  apply: 'serve',
  configureServer({ httpServer }) {
    if (!httpServer || process.env.VITEST) return;
    const file = fileURLToPath(new URL('./data/rooms.json', import.meta.url));
    attachSockets(httpServer, createStore({ file }));
  },
};

export default defineConfig({ plugins: [react(), rooms] });
