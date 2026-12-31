import { useState } from 'react';
import { loadGame, loadSession, saveSession } from './storage.js';
import LocalGame from './screens/LocalGame.jsx';
import OnlineGame from './screens/OnlineGame.jsx';

// Lee el enlace del QR una sola vez y limpia la barra de direcciones.
function readLink() {
  const code = new URLSearchParams(location.search).get('sala')?.toUpperCase() ?? '';
  const rejoin = location.hash.match(/^#volver=(\w+)\.([\w-]+)$/);
  if (rejoin) saveSession({ code: rejoin[1], token: rejoin[2] });
  else if (code && loadSession() && loadSession().code !== code) saveSession(null);
  if (code || rejoin) history.replaceState(null, '', location.pathname);
  return { code, online: Boolean(code || rejoin) };
}

const link = readLink();

function initialMode() {
  if (link.online || loadSession()) return 'online';
  return loadGame() ? 'local' : null;
}

export default function App() {
  const [mode, setMode] = useState(initialMode);
  const [code, setCode] = useState(link.code);

  const exit = () => {
    setCode('');
    setMode(null);
  };

  if (mode === 'local') return <LocalGame onExit={exit} />;
  if (mode === 'online' || mode === 'virtual') {
    return <OnlineGame code={code} virtual={mode === 'virtual'} onExit={exit} />;
  }

  return (
    <main className="page">
      <h1>Banca de mesa</h1>
      <button className="action" onClick={() => setMode('local')}>
        📱 Un solo dispositivo<small>Una persona maneja toda la plata</small>
      </button>
      <button className="action" onClick={() => setMode('online')}>
        👥 Cada uno en su celular<small>Se entran escaneando un QR</small>
      </button>
      <button className="action" onClick={() => setMode('virtual')}>
        🌎 Magnate Casero · 100% virtual<small>Tablero, dados y propiedades en línea</small>
      </button>
    </main>
  );
}
