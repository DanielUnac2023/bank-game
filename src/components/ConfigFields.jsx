import { GROUPS } from '../game/config.js';

const FIELDS = [
  ['initialMoney', 'Dinero inicial'],
  ['salary', 'Paso por salida'],
  ['jailFine', 'Salir de la cárcel'],
  ['incomeTax', 'Impuesto sobre la renta'],
  ['luxuryTax', 'Impuesto de lujo'],
];

const PRICE_FIELDS = [
  ['house', 'buy', 'Casa: compra'],
  ['house', 'sell', 'Casa: venta'],
  ['hotel', 'buy', 'Hotel: compra'],
  ['hotel', 'sell', 'Hotel: venta'],
];

export default function ConfigFields({ config, onChange }) {
  const setPrice = (groupId, type, op, value) =>
    onChange({
      ...config,
      prices: {
        ...config.prices,
        [groupId]: {
          ...config.prices[groupId],
          [type]: { ...config.prices[groupId][type], [op]: value },
        },
      },
    });

  const numberInput = (value, set) => (
    <input
      type="number"
      inputMode="numeric"
      min="1"
      step="1"
      required
      value={value}
      onChange={(e) => set(e.target.value === '' ? '' : Number(e.target.value))}
    />
  );

  return (
    <details className="card">
      <summary>Cambiar valores iniciales</summary>
      {FIELDS.map(([key, label]) => (
        <label className="field" key={key}>
          {label}
          {numberInput(config[key], (v) => onChange({ ...config, [key]: v }))}
        </label>
      ))}
      {GROUPS.map((group) => (
        <fieldset key={group.id}>
          <legend>{group.name}</legend>
          {PRICE_FIELDS.map(([type, op, label]) => (
            <label className="field" key={label}>
              {label}
              {numberInput(config.prices[group.id][type][op], (v) => setPrice(group.id, type, op, v))}
            </label>
          ))}
        </fieldset>
      ))}
    </details>
  );
}
