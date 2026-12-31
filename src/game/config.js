export const BANK = 'bank';

export const GROUPS = [
  { id: 'g50', name: 'Marrón / Celeste', colors: ['#8d5524', '#8fd3f4'] },
  { id: 'g100', name: 'Rosa / Naranja', colors: ['#e84393', '#f39c12'] },
  { id: 'g150', name: 'Rojo / Amarillo', colors: ['#e74c3c', '#f1c40f'] },
  { id: 'g200', name: 'Verde / Azul', colors: ['#27ae60', '#1f4e9c'] },
];

const price = (value) => ({
  house: { buy: value, sell: value / 2 },
  hotel: { buy: value, sell: value / 2 },
});

export const DEFAULT_CONFIG = {
  initialMoney: 1500,
  salary: 200,
  jailFine: 50,
  incomeTax: 200,
  luxuryTax: 100,
  prices: { g50: price(50), g100: price(100), g150: price(150), g200: price(200) },
};

export const BUILDINGS = { house: 'Casa', hotel: 'Hotel' };
