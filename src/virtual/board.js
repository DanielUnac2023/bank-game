// Tablero "Magnate Casero": 40 casillas en un cuadrado de 11x11.
import { GROUPS } from '../game/config.js';

// Ocho colores, repartidos en los cuatro niveles de precio de casas.
export const COLORS = GROUPS.flatMap((g) => g.colors.map((color) => ({ color, tier: g.id })));

// short es lo que cabe en la casilla; el nombre completo se ve al tocarla.
// La posición en la lista es el orden del recorrido, desde la Salida.
const city = (name, short, place, group, price) => ({ type: 'city', name, short, place, group, price, icon: '' });
const station = (name, short) => ({ type: 'transport', name, short, price: 200, icon: '🚉' });
const service = (name, short, icon) => ({ type: 'service', name, short, price: 150, icon });
const luck = () => ({ type: 'card', deck: 'luck', name: 'Suerte', icon: '❓' });
const box = () => ({ type: 'card', deck: 'box', name: 'Caja de Sorpresas', short: 'Caja Sorpresas', icon: '🎁' });
const tax = (name, short, key, icon) => ({ type: 'tax', name, short, key, icon });

export const SQUARES = [
  { type: 'start', name: 'Salida', icon: '🏁' },
  city('Machu Picchu', 'Machu Picchu', 'Perú', 0, 60),
  box(),
  city('Chichén Itzá', 'Chichén Itzá', 'México', 0, 70),
  tax('Impuesto sobre la Renta', 'Renta', 'incomeTax', '🧾'),
  station('Estación Grand Central (Nueva York)', 'Grand Central'),
  city('Acrópolis de Atenas', 'Acrópolis', 'Grecia', 1, 90),
  luck(),
  city('Coliseo Romano', 'Coliseo', 'Italia', 1, 100),
  city('Gran Muralla China', 'Muralla China', 'China', 1, 110),
  { type: 'jail', name: 'Cárcel / Solo visita', short: 'Cárcel', icon: '🚔' },
  city('Taj Mahal', 'Taj Mahal', 'India', 2, 130),
  service('Compañía de Electricidad', 'Electricidad', '💡'),
  city('Petra', 'Petra', 'Jordania', 2, 140),
  city('Cristo Redentor', 'Cristo Redentor', 'Brasil', 2, 150),
  station('Estación Shinjuku (Tokio)', 'Shinjuku'),
  city('Sagrada Familia', 'Sagrada Familia', 'España', 3, 170),
  box(),
  city('Big Ben', 'Big Ben', 'Reino Unido', 3, 180),
  city('Torre Eiffel', 'Torre Eiffel', 'Francia', 3, 190),
  { type: 'rest', name: 'Parking Gratuito', short: 'Parking', icon: '🅿️' },
  city('Pirámides de Guiza', 'Pirámides', 'Egipto', 4, 210),
  luck(),
  city('Ópera de Sídney', 'Ópera Sídney', 'Australia', 4, 220),
  city('Monte Fuji', 'Monte Fuji', 'Japón', 4, 230),
  station('Estación Gare du Nord (París)', 'Gare du Nord'),
  city('Cataratas del Niágara', 'Niágara', 'Canadá / EE. UU.', 5, 250),
  city('Gran Cañón', 'Gran Cañón', 'EE. UU.', 5, 260),
  service('Compañía de Agua', 'Agua', '🚰'),
  city('Islas Galápagos', 'Galápagos', 'Ecuador', 5, 270),
  { type: 'gojail', name: 'Ve a la Cárcel', short: 'A la cárcel', icon: '👮' },
  city('Estatua de la Libertad', 'Estatua Libertad', 'EE. UU.', 6, 290),
  city('Times Square', 'Times Square', 'Nueva York', 6, 300),
  box(),
  city('Central Park', 'Central Park', 'Nueva York', 6, 310),
  station('Estación King’s Cross (Londres)', 'King’s Cross'),
  luck(),
  city('Burj Khalifa', 'Burj Khalifa', 'Dubái', 7, 360),
  tax('Impuesto de Lujo', 'Lujo', 'luxuryTax', '💎'),
  city('Monte Everest', 'Everest', 'Nepal / Tíbet', 7, 390),
].map((square, id) => ({ ...square, id }));

export const JAIL = 10;
export const HOUSE_SUPPLY = 32;
export const HOTEL_SUPPLY = 12;
export const PROPERTIES = SQUARES.filter((s) => s.price);
export const inGroup = (group) => SQUARES.filter((s) => s.group === group);

// Dos mazos: Suerte mueve por el mapa y la Caja de Sorpresas reparte plata.
export const DECKS = {
  luck: [
    { text: 'Vuelta al mundo completa: viaja a la Salida.', goTo: 0 },
    { text: 'Cena con vista: viaja a la Torre Eiffel.', goTo: 19 },
    { text: 'Caminata histórica: viaja a la Gran Muralla China.', goTo: 9 },
    { text: 'Foto obligada: viaja a la Estatua de la Libertad.', goTo: 31 },
    { text: 'Olvidaste la cámara. Retrocede 2 casillas.', back: 2 },
    { text: 'Corre al tren: avanza hasta la siguiente estación.', nextTransport: true },
    { text: 'Pasaporte vencido. Vas a la cárcel.', jail: true },
    { text: 'Salvoconducto: guárdalo para salir de la cárcel.', pass: true },
    { text: 'Multa por volar un dron donde no era. Paga $90.', money: -90 },
    { text: 'Ganaste un concurso de fotografía. Recibe $120.', money: 120 },
  ],
  box: [
    { text: 'Te devolvieron el depósito del hotel. Recibe $60.', money: 60 },
    { text: 'Vendiste tus fotos del viaje. Recibe $140.', money: 140 },
    { text: 'Encontraste plata en la maleta vieja. Recibe $80.', money: 80 },
    { text: 'Perdiste una conexión. Paga $70.', money: -70 },
    { text: 'Exceso de recuerdos en la maleta. Paga $40.', money: -40 },
    { text: 'Ganaste el karaoke del hostal: cada jugador te da $30.', fromEach: 30 },
    { text: 'Invitas las pizzas: dale $30 a cada jugador.', toEach: 30 },
    { text: 'Salvoconducto: guárdalo para salir de la cárcel.', pass: true },
    { text: 'Temporada de lluvias: paga $30 por casa y $120 por hotel.', repairs: [30, 120] },
  ],
};
