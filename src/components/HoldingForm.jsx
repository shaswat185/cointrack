import { useState } from 'react';
import { useSettings } from '../context/contexts';
import { validateHolding } from '../lib/portfolio';

/** Pass `coinId` to fix the coin, or `coins` to let the user pick one. */
export function HoldingForm({ coinId, coins, defaultPrice }) {
  const { currency, addHolding } = useSettings();
  const [form, setForm] = useState({ coinId: coinId ?? '', quantity: '', buyPrice: null });
  const [errors, setErrors] = useState({});
  const [added, setAdded] = useState(false);
  const buyPrice = form.buyPrice ?? (defaultPrice != null ? String(defaultPrice) : '');

  const set = (name) => (event) => {
    setForm((f) => ({ ...f, [name]: event.target.value }));
    setAdded(false);
  };

  const submit = (event) => {
    event.preventDefault();
    const values = { ...form, buyPrice };
    const found = validateHolding(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    addHolding({
      coinId: values.coinId,
      quantity: Number(values.quantity),
      buyPrice: Number(values.buyPrice),
      currency,
    });
    setForm({ coinId: coinId ?? '', quantity: '', buyPrice: null });
    setAdded(true);
  };

  const error = (name) => errors[name] && <small className="field-error">{errors[name]}</small>;

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h2>Add holding</h2>
      <div className="form-row">
        {coins && (
          <label>
            Coin
            <select value={form.coinId} onChange={set('coinId')}>
              <option value="">Select…</option>
              {coins.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            {error('coinId')}
          </label>
        )}
        <label>
          Quantity
          <input inputMode="decimal" value={form.quantity} onChange={set('quantity')} />
          {error('quantity')}
        </label>
        <label>
          Buy price per coin ({currency.toUpperCase()})
          <input inputMode="decimal" value={buyPrice} onChange={set('buyPrice')} />
          {error('buyPrice')}
        </label>
        <button type="submit" className="button primary">Add to portfolio</button>
      </div>
      {added && <p className="up" role="status">Added to your portfolio.</p>}
    </form>
  );
}
