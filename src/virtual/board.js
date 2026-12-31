// Tablero "Magnate Casero": 40 casillas en un cuadrado de 11x11.
import { GROUPS } from '../game/config.js';

// Ocho colores, repartidos en los cuatro niveles de precio de casas.
export const COLORS = GROUPS.flatMap((g) => g.colors.map((color) => ({ color, tier: g.id })));

// short es lo que cabe en la casilla; el nombre completo se ve al tocarla.
const city = (name, short, place, group, price) => ({ type: 'city', name, short, place, group, price, icon: '' });
const transport = (name, short, icon) => ({ type: 'transport', name, short, price: 200, icon });
const service = (name, icon) => ({ type: 'service', name, price: 150, icon });
const card = () => ({ type: 'card', name: 'Sorpresa', icon: '🎁' });
const tax = (name, short, key, icon) => ({ type: 'tax', name, short, key, icon });

export const SQUARES = [
  { type: 'start', name: 'Salida', icon: '🏁' },
  city('Bourbon Street', 'Bourbon', 'Nueva Orleans', 0, 60),
  card(),
  city('Route 66', 'Route 66', 'Arizona', 0, 70),
  transport('Aeropuerto de Miami', 'Aerop. Miami', '✈️'),
  tax('Tasa de turismo', 'Turismo', 'incomeTax', '🧾'),
  city('French Quarter', 'French Q.', 'Nueva Orleans', 1, 90),
  city('Alamo Plaza', 'Alamo', 'San Antonio', 1, 100),
  card(),
  city('Beale Street', 'Beale St.', 'Memphis', 1, 110),
  { type: 'jail', name: 'Retén', icon: '🚧' },
  city('South Beach', 'South Beach', 'Miami', 2, 130),
  city('Ocean Drive', 'Ocean Dr.', 'Miami', 2, 140),
  service('Energía', '💡'),
  city('Wynwood Walls', 'Wynwood', 'Miami', 2, 150),
  transport('Tranvía de San Francisco', 'Tranvía SF', '🚋'),
  city('Fisherman’s Wharf', 'Fisherman', 'San Francisco', 3, 170),
  city('Lombard Street', 'Lombard', 'San Francisco', 3, 180),
  card(),
  city('Golden Gate Park', 'Golden Gate', 'San Francisco', 3, 190),
  { type: 'rest', name: 'Mirador', icon: '🌄' },
  city('Magnificent Mile', 'Magnif. Mile', 'Chicago', 4, 210),
  city('Navy Pier', 'Navy Pier', 'Chicago', 4, 220),
  card(),
  city('Millennium Park', 'Millennium', 'Chicago', 4, 230),
  transport('Metro de Chicago', 'Metro Chic.', '🚇'),
  city('Las Vegas Strip', 'The Strip', 'Las Vegas', 5, 250),
  city('Fremont Street', 'Fremont', 'Las Vegas', 5, 260),
  service('Acueducto', '🚰'),
  city('Hollywood Boulevard', 'Hollywood', 'Los Ángeles', 5, 270),
  { type: 'gojail', name: 'Al retén', icon: '👮' },
  city('Rodeo Drive', 'Rodeo Dr.', 'Beverly Hills', 6, 290),
  city('Sunset Boulevard', 'Sunset', 'Los Ángeles', 6, 300),
  transport('Ferry de Nueva York', 'Ferry NY', '⛴️'),
  card(),
  city('Santa Monica Pier', 'Santa Monica', 'California', 6, 310),
  tax('Exceso de equipaje', 'Equipaje', 'luxuryTax', '🧳'),
  city('Times Square', 'Times Sq.', 'Nueva York', 7, 360),
  card(),
  city('Fifth Avenue', 'Fifth Ave.', 'Nueva York', 7, 390),
].map((square, id) => ({ ...square, id }));

export const JAIL = 10;
export const HOUSE_SUPPLY = 32;
export const HOTEL_SUPPLY = 12;
export const PROPERTIES = SQUARES.filter((s) => s.price);
export const inGroup = (group) => SQUARES.filter((s) => s.group === group);

export const CARDS = [
  { text: 'Ganaste en una máquina de Las Vegas. Recibe $120.', money: 120 },
  { text: 'Te devolvieron el depósito del hotel. Recibe $60.', money: 60 },
  { text: 'Vendiste tus fotos del viaje. Recibe $140.', money: 140 },
  { text: 'Se pinchó el carro en la carretera. Paga $70.', money: -70 },
  { text: 'Multa por parquear en la playa. Paga $90.', money: -90 },
  { text: 'Ganaste el karaoke en Beale Street: cada jugador te da $30.', fromEach: 30 },
  { text: 'Invitas las hamburguesas: dale $30 a cada jugador.', toEach: 30 },
  { text: 'Vuelo de regreso: viaja a la Salida.', goTo: 0 },
  { text: 'Noche de luces: viaja a Las Vegas Strip.', goTo: 26 },
  { text: 'Tarde de jazz: viaja al French Quarter.', goTo: 6 },
  { text: 'Olvidaste la cámara. Retrocede 2 casillas.', back: 2 },
  { text: 'Toma el siguiente transporte.', nextTransport: true },
  { text: 'Pasaporte vencido. Vas al retén.', jail: true },
  { text: 'Salvoconducto: guárdalo para salir del retén.', pass: true },
  { text: 'Temporada de huracanes: paga $30 por casa y $120 por hotel.', repairs: [30, 120] },
];
