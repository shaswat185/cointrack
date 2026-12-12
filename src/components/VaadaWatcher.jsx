import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { marketsQuery } from '../api/queries';
import { CURRENCIES, useSettings } from '../context/contexts';
import { useResource } from '../hooks/useResource';
import { formatMoney } from '../lib/format';
import { findUnlock } from '../lib/vaada';

function CurrencyWatch({ currency, sealed }) {
  const { updateVaada } = useSettings();
  const ids = [...new Set(sealed.map((v) => v.coinId))].sort();
  const { data, updatedAt } = useResource(marketsQuery({ currency, ids }), { refreshMs: 95_000 });

  useEffect(() => {
    if (!data) return;
    for (const vaada of sealed) {
      const coin = data.find((c) => c.id === vaada.coinId);
      if (!coin) continue;
      const unlocked = findUnlock(vaada, {
        price: coin.current_price,
        updatedAt,
        sparkline: coin.sparkline_in_7d?.price,
      });
      if (unlocked) updateVaada(vaada.id, { unlocked });
    }
  }, [data, updatedAt, sealed, updateVaada]);

  return null;
}

/** Watches sealed notes on every page and announces the ones that open. */
export function VaadaWatcher() {
  const { vaadas, updateVaada } = useSettings();
  const opened = vaadas.filter((v) => v.unlocked && !v.seen);

  return (
    <>
      {CURRENCIES.map((currency) => {
        const sealed = vaadas.filter((v) => !v.unlocked && v.currency === currency);
        return sealed.length ? <CurrencyWatch key={currency} currency={currency} sealed={sealed} /> : null;
      })}
      {opened.length > 0 && (
        <section className="vaada-banner" aria-label="Vaada opened">
          {opened.map((v) => (
            <div key={v.id}>
              <p>
                🔓 <Link to={`/coin/${v.coinId}`}>{v.coinName}</Link> reached{' '}
                {formatMoney(v.unlocked.price, v.currency)}. You told yourself:
              </p>
              <blockquote>{v.note}</blockquote>
              <button type="button" className="button" onClick={() => updateVaada(v.id, { seen: true })}>
                Got it
              </button>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
