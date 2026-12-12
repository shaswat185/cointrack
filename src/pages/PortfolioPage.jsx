import { useState } from 'react';
import { Link } from 'react-router-dom';
import { marketsQuery, ratesQuery } from '../api/queries';
import { Change } from '../components/Change';
import { HoldingForm } from '../components/HoldingForm';
import { ErrorState, StaleNotice } from '../components/States';
import { useSettings } from '../context/contexts';
import { useResource } from '../hooks/useResource';
import { useTitle } from '../hooks/useTitle';
import { formatMoney, tone } from '../lib/format';
import { summarizePortfolio } from '../lib/portfolio';

const signed = (value, currency) =>
  value === null ? '—' : `${value > 0 ? '+' : ''}${formatMoney(value, currency)}`;

function RemoveButton({ name, onConfirm }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      className={`button${armed ? ' danger' : ''}`}
      aria-label={armed ? `Confirm removing ${name}` : `Remove ${name}`}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      onBlur={() => setArmed(false)}
    >
      {armed ? 'Confirm?' : 'Remove'}
    </button>
  );
}

export default function PortfolioPage() {
  useTitle('Portfolio');
  const { currency, holdings, removeHolding } = useSettings();

  const top = useResource(marketsQuery({ currency }));
  const ids = [...new Set(holdings.map((h) => h.coinId))].sort();
  const held = useResource(ids.length ? marketsQuery({ currency, ids }) : null, {
    refreshMs: 60_000,
    group: `holdings:${currency}`,
  });
  const needsRates = holdings.some((h) => h.currency !== currency);
  const rates = useResource(needsRates ? ratesQuery() : null);

  const coins = Object.fromEntries((held.data ?? []).map((c) => [c.id, c]));
  const prices = Object.fromEntries((held.data ?? []).map((c) => [c.id, c.current_price]));
  const { rows, totals } = summarizePortfolio(holdings, prices, currency, rates.data?.rates);
  const nameOf = (id) => coins[id]?.name ?? id;
  const error = held.error ?? rates.error;

  return (
    <>
      <h1>Portfolio</h1>
      <p className="muted">Saved only in this browser. Nothing is sent to a server.</p>

      {holdings.length === 0 ? (
        <p className="state">No holdings yet. Add one below to track profit and loss.</p>
      ) : (
        <>
          {error && !held.data && <ErrorState error={error} onRetry={held.refresh} />}
          {held.data && <StaleNotice error={error} />}
          <dl className="stats">
            <div>
              <dt>Current value</dt>
              <dd>{formatMoney(totals.value, currency)}</dd>
            </div>
            <div>
              <dt>Invested</dt>
              <dd>{formatMoney(totals.cost, currency)}</dd>
            </div>
            <div>
              <dt>Profit / loss</dt>
              <dd className={tone(totals.profit)}>
                {signed(totals.profit, currency)} <Change value={totals.profitPercent ?? undefined} />
              </dd>
            </div>
          </dl>
          {totals.incomplete && <p className="notice">Some holdings have no price yet and are not in the totals.</p>}
          {needsRates && (
            <p className="muted">Buy prices in another currency are converted at today’s exchange rate.</p>
          )}
          <div className="table-scroll">
            <table className="holdings" aria-label="Holdings">
              <thead>
                <tr>
                  <th scope="col" className="left">Coin</th>
                  <th scope="col" className="wide">Quantity</th>
                  <th scope="col" className="wide">Price</th>
                  <th scope="col">Value</th>
                  <th scope="col">Profit / loss</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="left">
                      <Link to={`/coin/${row.coinId}`}>{nameOf(row.coinId)}</Link>
                      <div className="narrow muted">× {row.quantity}</div>
                    </td>
                    <td className="wide">{row.quantity}</td>
                    <td className="wide">{formatMoney(row.price, currency)}</td>
                    <td>{formatMoney(row.value, currency)}</td>
                    <td className="pnl">
                      <span className={tone(row.profit)}>{signed(row.profit, currency)}</span>{' '}
                      <Change value={row.profitPercent ?? undefined} />
                    </td>
                    <td>
                      <RemoveButton name={nameOf(row.coinId)} onConfirm={() => removeHolding(row.id)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <HoldingForm coins={top.data ?? []} />
      <p className="muted">For a coin that is not in this list, open its page and add it from there.</p>
    </>
  );
}
