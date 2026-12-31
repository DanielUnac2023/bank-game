# Banca de mesa

Lleva el dinero de juegos de mesa de compraventa de propiedades.

**Pruébalo:** https://bank-game-2dbv.onrender.com/

> Usa un plan gratuito: si lleva un rato sin visitas, tarda cerca de un minuto en abrir.

## Qué hace

- Tres modos: un solo dispositivo, cada jugador en su celular uniéndose por QR,
  o partida 100% virtual con tablero.
- Historial compartido en tiempo real, con correcciones que quedan a la vista.
- Botones flotantes que cada jugador acomoda a su gusto.
- Partidas temporales, sin cuentas ni contraseñas.

## Partida 100% virtual

Tablero original "Gira por Colombia" de 32 casillas: dados en el servidor,
compra, subasta, arriendos, casas y hoteles, hipotecas, negocios entre
jugadores, retén, cartas Sorpresa y quiebra. Las reglas están en
`src/virtual/rules.js`.

## Cómo está hecho

React y Vite en el cliente; Node.js, Express y Socket.IO en el servidor; Vitest
para las pruebas. Las reglas del dinero (`src/game`) son funciones puras que
comparten los dos modos, y el servidor decide los permisos a partir de un token
secreto por jugador.

## Jugar

```bash
npm install
npm run build
npm start                # http://localhost:3000
```

El anfitrión abre la app, elige "Cada uno en su celular" y muestra el QR. En
este modo los celulares deben estar en la misma wifi que el computador (o la
app debe estar publicada en internet). Si Windows pregunta, permite el acceso
de Node.js en redes privadas.

## Desarrollo

```bash
npm run dev              # solo en este computador
npm run dev:red          # también desde celulares en la misma red
npm test
```

## Datos

- Un solo dispositivo: en el navegador.
- En línea: en `data/rooms.json` del servidor, solo mientras dura la partida.
- En ambos casos se borran al terminar o 24 horas después del último movimiento.

## Reglas

- El jugador mueve la plata que sale de su cuenta; la que sale del banco la
  mueve el banquero (el anfitrión). "Todos me pagan" la activa quien cobra.
- Un pago sin fondos se bloquea. En "todos me pagan" queda una deuda pendiente.
- Las casas se cuentan por color. Un hotel requiere 4 casas y las reemplaza.
- Deshacer agrega una línea al historial; no borra nada.
