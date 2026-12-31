import { useState } from 'react';
import { DEFAULT_CONFIG } from '../game/config.js';
import { useRoom } from '../useRoom.js';
import { useNotice } from '../useNotice.jsx';
import ConfigFields from '../components/ConfigFields.jsx';
import QrLink from '../components/QrLink.jsx';
import Sheet from '../components/Sheet.jsx';
import Table from '../components/Table.jsx';
import Summary from './Summary.jsx';

function Entry({ code, onEnter, onBack }) {
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState(code);
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [creating, setCreating] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    if (creating) onEnter('create', { name, config });
    else onEnter('join', { code: joinCode, name });
  };

  return (
    <form className="page" onSubmit={submit}>
      <button type="button" onClick={onBack}>
        ← Volver
      </button>
      <h1>{creating ? 'Crear partida' : 'Unirse a una partida'}</h1>
      <input
        aria-label="Tu nombre"
        placeholder="Tu nombre"
        maxLength="14"
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {creating ? (
        <ConfigFields config={config} onChange={setConfig} />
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

// Para quien cambió de celular o borró el navegador.
function Reconnect({ room, addresses, request }) {
  const [player, setPlayer] = useState(null);

  const show = async (index) => {
    const reply = await request('rejoin', { index });
    if (reply) setPlayer({ index, token: reply.token });
  };

  return (
    <section className="card">
      <h2>Reconectar un jugador</h2>
      <div className="players wrap">
        {room.players.map((p, i) => (
          <button key={p.name} onClick={() => show(i)}>
            {p.name} {p.connected ? '🟢' : '⚪'}
          </button>
        ))}
      </div>
      {player && (
        <Sheet title={`QR de ${room.players[player.index].name}`} onClose={() => setPlayer(null)}>
          <p>Que solo lo escanee esa persona: con él entra con su saldo.</p>
          <QrLink suffix={`#volver=${room.code}.${player.token}`} addresses={addresses} />
        </Sheet>
      )}
    </section>
  );
}

export default function OnlineGame({ code, onExit }) {
  const [toast, notify] = useNotice();
  const { room, finished, online, addresses, request, enter } = useRoom(notify);

  const dispatch = async (action) => {
    const reply = await request('action', { action });
    if (reply) notify(true, `✓ ${reply.label}`);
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
    ) : (
      <Summary game={finished} onClose={onExit} />
    );
  } else if (!room) {
    screen = <Entry code={code} onEnter={enter} onBack={onExit} />;
  } else if (!room.game) {
    screen = <Lobby room={room} addresses={addresses} request={request} />;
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
