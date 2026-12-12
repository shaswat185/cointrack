import { useState } from 'react';
import { useSettings } from '../context/contexts';
import { NOTE_LIMIT, validateVaada } from '../lib/vaada';
import { VaadaList } from './VaadaList';

/** A note to your future self that stays hidden until the price reaches a level you chose. */
export function VaadaPanel({ coinId, coinName, price }) {
  const { currency, vaadas, addVaada } = useSettings();
  const [target, setTarget] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const own = vaadas.filter((v) => v.coinId === coinId);

  const submit = (event) => {
    event.preventDefault();
    const found = validateVaada({ note, target, price });
    setErrors(found);
    if (Object.keys(found).length) return;
    const level = Number(target);
    addVaada({
      coinId,
      coinName,
      currency,
      target: level,
      direction: level > price ? 'above' : 'below',
      note: note.trim(),
    });
    setTarget('');
    setNote('');
  };

  return (
    <section className="card vaada">
      <h2>Vaada · a sealed note to your future self</h2>
      <p className="muted">
        Decide calmly now what you should do later. The note stays hidden until the price reaches your level.
      </p>
      <form className="form-row" onSubmit={submit} noValidate>
        <label>
          Open when price reaches ({currency.toUpperCase()})
          <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
          {errors.target && <small className="field-error">{errors.target}</small>}
        </label>
        <label className="grow">
          Message to your future self
          <textarea
            rows="2"
            maxLength={NOTE_LIMIT}
            placeholder="If it falls this far, do not panic sell. You bought for 3 years."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {errors.note && <small className="field-error">{errors.note}</small>}
        </label>
        <button type="submit" className="button primary">Seal it</button>
      </form>
      {own.length > 0 && <VaadaList vaadas={own} />}
      <p className="muted small">
        Saved in this browser only. Checked while CoinTrack is open, and against the last 7 days when you return.
      </p>
    </section>
  );
}
