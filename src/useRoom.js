import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { loadSession, saveSession } from './storage.js';

// Conexión con la sala. El servidor manda el estado completo en cada cambio.
export function useRoom(notify) {
  const [room, setRoom] = useState(null);
  const [finished, setFinished] = useState(null);
  const [online, setOnline] = useState(false);
  const [addresses, setAddresses] = useState([]);
  const socket = useRef(null);
  const busy = useRef(false);

  const forget = () => {
    saveSession(null);
    setRoom(null);
  };

  useEffect(() => {
    const s = io();
    socket.current = s;
    s.on('connect', async () => {
      setOnline(true);
      s.emit('lan', {}, (r) => r.ok && setAddresses(r.addresses));
      const session = loadSession();
      if (!session) return;
      s.emit('resume', session, (r) => {
        if (r.ok) return;
        forget();
        notify(false, r.error);
      });
    });
    s.on('disconnect', () => setOnline(false));
    s.on('state', setRoom);
    s.on('gone', (reason) => {
      forget();
      notify(false, reason);
    });
    s.on('finished', (game) => {
      forget();
      setFinished(game ?? { cancelled: true });
    });
    return () => s.disconnect();
  }, []);

  // Sin conexión no se encola nada: un pago viejo no debe aplicarse más tarde.
  const request = async (event, payload = {}) => {
    if (busy.current) return null;
    if (!socket.current?.connected) {
      notify(false, 'Sin conexión. Espera un momento e intenta de nuevo.');
      return null;
    }
    busy.current = true;
    try {
      const reply = await socket.current.timeout(6000).emitWithAck(event, payload);
      if (reply.ok) return reply;
      notify(false, reply.error);
    } catch {
      notify(false, 'No hubo respuesta. Revisa el historial antes de repetir.');
    } finally {
      busy.current = false;
    }
    return null;
  };

  const enter = async (event, payload) => {
    const reply = await request(event, payload);
    if (reply) saveSession({ code: reply.code, token: reply.token });
  };

  return { room, finished, online, addresses, request, enter };
}
