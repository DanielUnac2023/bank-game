// Servidor para jugar: entrega la app compilada y atiende las partidas.
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createStore } from './rooms.js';
import { attachSockets } from './socket.js';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const port = Number(process.env.PORT) || 3000;

const app = express();
app.use(express.static(path('../dist')));

const server = createServer(app);
attachSockets(server, createStore({ file: path('../data/rooms.json') }));
server.listen(port, () => console.log(`Banca de mesa en http://localhost:${port}`));
