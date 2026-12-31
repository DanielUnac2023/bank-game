// Tablero original "Gira por Colombia": 32 casillas en un cuadrado de 9x9.
import { GROUPS } from '../game/config.js';

// Ocho colores, repartidos en los cuatro niveles de precio de casas.
export const COLORS = GROUPS.flatMap((g) => g.colors.map((color) => ({ color, tier: g.id })));

const city = (name, group, price) => ({ type: 'city', name, group, price, icon: '' });
const transport = (name, icon) => ({ type: 'transport', name, price: 200, icon });
const service = (name, icon) => ({ type: 'service', name, price: 150, icon });
const card = () => ({ type: 'card', name: 'Sorpresa', icon: '🎁' });
const tax = (name, key, icon) => ({ type: 'tax', name, key, icon });

export const SQUARES = [
  { type: 'start', name: 'Salida', icon: '🏁' },
  city('Riosucio', 0, 60),
  card(),
  city('Aracataca', 0, 70),
  tax('Predial', 'incomeTax', '🧾'),
  transport('Muelle del Magdalena', '⛴️'),
  city('Salento', 1, 100),
  city('Jardín', 1, 110),
  { type: 'jail', name: 'Retén', icon: '🚧' },
  city('Barichara', 2, 130),
  service('Energía', '💡'),
  city('Villa de Leyva', 2, 140),
  city('Popayán', 3, 160),
  card(),
  city('Tunja', 3, 170),
  city('Pasto', 3, 180),
  { type: 'rest', name: 'Mirador', icon: '🌄' },
  city('Bucaramanga', 4, 210),
  transport('Terminal del Sur', '🚌'),
  city('Manizales', 4, 220),
  card(),
  city('Pereira', 5, 250),
  service('Acueducto', '🚰'),
  city('Santa Marta', 5, 260),
  { type: 'gojail', name: 'Al retén', icon: '👮' },
  city('Barranquilla', 6, 290),
  city('Cali', 6, 300),
  transport('Aeropuerto El Dorado', '✈️'),
  city('Cartagena', 7, 330),
  tax('Valorización', 'luxuryTax', '💎'),
  city('Medellín', 7, 350),
  city('Bogotá', 7, 380),
].map((square, id) => ({ ...square, id }));

export const JAIL = 8;
export const PROPERTIES = SQUARES.filter((s) => s.price);
export const inGroup = (group) => SQUARES.filter((s) => s.group === group);

export const CARDS = [
  { text: 'Ganaste el concurso de la feria. Recibe $100.', money: 100 },
  { text: 'Devolución de impuestos. Recibe $50.', money: 50 },
  { text: 'Vendiste café de tu finca. Recibe $150.', money: 150 },
  { text: 'Arreglo de la moto. Paga $50.', money: -50 },
  { text: 'Comparendo por mal parqueo. Paga $80.', money: -80 },
  { text: 'Es tu cumpleaños: cada jugador te da $20.', fromEach: 20 },
  { text: 'Invitas el tinto: dale $20 a cada jugador.', toEach: 20 },
  { text: 'Vuelo directo a la Salida.', goTo: 0 },
  { text: 'Feria de Cali: viaja a Cali.', goTo: 26 },
  { text: 'Vacaciones en el Eje Cafetero: viaja a Salento.', goTo: 6 },
  { text: 'Se te quedó la maleta. Retrocede 3 casillas.', back: 3 },
  { text: 'Avanza hasta el siguiente transporte.', nextTransport: true },
  { text: 'Papeles vencidos. Vas al retén.', jail: true },
  { text: 'Salvoconducto: guárdalo para salir del retén.', pass: true },
  { text: 'Temporada de lluvias: paga $25 por casa y $100 por hotel.', repairs: [25, 100] },
];
