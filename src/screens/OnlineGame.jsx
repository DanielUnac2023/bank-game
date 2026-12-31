import { useState } from 'react';
import { DEFAULT_CONFIG } from '../game/config.js';
import { useRoom } from '../useRoom.js';
import { useNotice } from '../useNotice.jsx';
import ConfigFields from '../components/ConfigFields.jsx';
import QrLink from '../components/QrLink.jsx';
import Reconnect from '../components/Reconnect.jsx';
import VirtualTable from '../virtual/ui/VirtualTable.jsx';
import Ranking from '../virtual/ui/Ranking.jsx';
import { MAX_PLAYERS } from '../virtual/rules.js';
import Table from '../components/Table.jsx';
import Summary from './Summary.jsx';

function Entry({ code, virtual, onEnter, onBack }) {
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState(code);
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [creating, setCreating] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    if (creating) onEnter('create', { name, config, mode: virtual ? 'virtual' : 'money' });
    else onEnter('join', { code: joinCode, name });
  };

  return (
    <form className="page" onSubmit={submit}>
      <button type="button" onClick={onBack}>
        ← Volver
      </button>
      <h1>{creating ? (virtual ? 'Crear partida virtual' : 'Crear partida') : 'Unirse a una partida'}</h1>
      {creating && virtual && <p>Tablero, dados y propiedades en la pantalla. De 2 a {MAX_PLAYERS} jugadores.</p>}
      <input
        aria-label="Tu nombre"
        placeholder="Tu nombre"
        maxLength="14"
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {creating ? (
        <ConfigFields config={config} onChange={setConfig} virtual={virtual} />
      ) : (
        <input
          aria-label="Código de la partida"
          placeholder="Código de la partida"
          maxLength="6"
          required
          autoCapitalize="characters"
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
        />
      )}
      <button className="primary">{creating ? 'Crear y mostrar QR' : 'Entrar'}</button>
      {!code && (
        <button type="button" onClick={() => setCreating(!creating)}>
          {creating ? 'Tengo un código' : 'Soy el anfitrión: crear partida'}
        </button>
      )}
    </form>
  );
}

function Lobby({ room, addresses, request }) {
  return (
    <main className="page">
      <h1>Sala {room.code}</h1>
      {room.mode === 'virtual' && <p>Partida 100% virtual: Gira por Colombia.</p>}
      {room.isHost ? (
        <QrLink suffix={`?sala=${room.code}`} addresses={addresses} />
      ) : (
        <p>Ya estás dentro. Espera a que el anfitrión empiece.</p>
      )}
      <section className="card">
        <h2>Jugadores ({room.players.length})</h2>
        {room.players.map((p, i) => (
          <div className="row" key={p.name}>
            <span>
              {p.name} {i === 0 && '(anfitrión)'} {!p.connected && '· sin conexión'}
            </span>
            {room.isHost && i > 0 && (
              <button aria-label={`Quitar a ${p.name}`} onClick={() => request('remove', { index: i })}>
                ✕
              </button>
            )}
          </div>
        ))}
      </section>
      {room.isHost && (
        <>
          <button className="primary" disabled={room.players.length < 2} onClick={() => request('start')}>
            Empezar partida
          </button>
          <button className="danger" onClick={() => request('finish')}>
            Cancelar partida
          </button>
        </>
      )}
    </main>
  );
}

export default function OnlineGame({ code, virtual, onExit }) {
  const [toast, notify] = useNotice();
  const { room, finished, online, addresses, request, enter } = useRoom(notify);

  const dispatch = async (action) => {
    const reply = await request('action', { action });
    if (reply?.label) notify(true, `✓ ${reply.label}`);
    return Boolean(reply);
  };

  let screen;
  if (finished) {
    screen = finished.cancelled ? (
      <main className="page">
        <p>La partida se canceló.</p>
        <button className="primary" onClick={onExit}>
          Volver al inicio
        </button>
      </main>
    ) : finished.props ? (
      <main className="page">
        <h1>Resumen final</h1>
        <p>Ordenado por patrimonio. Los datos de la partida ya se borraron.</p>
        <Ranking game={finished} />
        <button className="primary" onClick={onExit}>
          Nueva partida
        </button>
      </main>
    ) : (
      <Summary game={finished} onClose={onExit} />
    );
  } else if (!room) {
    screen = <Entry code={code} virtual={virtual} onEnter={enter} onBack={onExit} />;
  } else if (!room.game) {
    screen = <Lobby room={room} addresses={addresses} request={request} />;
  } else if (room.mode === 'virtual') {
    screen = (
      <VirtualTable
        game={room.game}
        players={room.players}
        selfId={room.you}
        isHost={room.isHost}
        dispatch={dispatch}
        onFinish={() => request('finish')}
        extra={<Reconnect room={room} addresses={addresses} request={request} />}
      />
    );
  } else {
    screen = (
      <Table
        game={room.game}
        selfId={room.you}
        isBanker={room.isHost}
        dispatch={dispatch}
        onFinish={() => request('finish')}
        extra={<Reconnect room={room} addresses={addresses} request={request} />}
      />
    );
  }

  return (
    <>
      {room && !online && <div className="offline">Sin conexión, reconectando…</div>}
      {screen}
      {toast}
    </>
  );
}
