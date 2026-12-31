import { useState } from 'react';
import QrLink from './QrLink.jsx';
import Sheet from './Sheet.jsx';

// Para quien cambió de celular o borró el navegador.
export default function Reconnect({ room, addresses, request }) {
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
