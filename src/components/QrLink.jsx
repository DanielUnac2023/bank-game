import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

const isLocalOnly = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

// QR de un enlace a esta app. Si se abrió como "localhost", se cambia por la
// dirección del computador en la red, que es la que un celular puede abrir.
export default function QrLink({ suffix, addresses }) {
  const [address, setAddress] = useState('');
  const [image, setImage] = useState('');
  const host = address || addresses[0];
  const origin =
    isLocalOnly && host ? `${location.protocol}//${host}${location.port ? `:${location.port}` : ''}` : location.origin;
  const url = `${origin}/${suffix}`;

  useEffect(() => {
    QRCode.toDataURL(url, { width: 480, margin: 2 }).then(setImage);
  }, [url]);

  return (
    <div className="qr">
      {image && <img src={image} alt="Código QR para entrar a la partida" />}
      <code>{url}</code>
      {isLocalOnly && addresses.length > 1 && (
        <label>
          Si el QR no abre, prueba otra red:
          <select value={host} onChange={(e) => setAddress(e.target.value)}>
            {addresses.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
