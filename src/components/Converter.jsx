import { useState } from 'react';

const trim = (n) => String(Number(n.toPrecision(10)));

/** Two linked inputs; whichever was typed last is the source of truth. */
export function Converter({ price, symbol, currency }) {
  const [input, setInput] = useState({ side: 'coin', text: '1' });
  if (!price) return null;

  const number = Number(input.text);
  const valid = input.text.trim() !== '' && Number.isFinite(number);
  const coin = input.side === 'coin' ? input.text : valid ? trim(number / price) : '';
  const fiat = input.side === 'fiat' ? input.text : valid ? trim(number * price) : '';

  return (
    <section className="card">
      <h2>Converter</h2>
      <div className="form-row">
        <label>
          Amount in {symbol}
          <input inputMode="decimal" value={coin} onChange={(e) => setInput({ side: 'coin', text: e.target.value })} />
        </label>
        <label>
          Amount in {currency.toUpperCase()}
          <input inputMode="decimal" value={fiat} onChange={(e) => setInput({ side: 'fiat', text: e.target.value })} />
        </label>
      </div>
    </section>
  );
}
