import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { chartQuery, coinQuery } from '../api/queries';
import { Change } from '../components/Change';
import { Converter } from '../components/Converter';
import { HoldingForm } from '../components/HoldingForm';
import { PriceChart } from '../components/PriceChart';
import { ErrorState, Skeleton, StaleNotice } from '../components/States';
import { WatchButton } from '../components/WatchButton';
import { useSettings } from '../context/contexts';
import { useResource } from '../hooks/useResource';
import { useTitle } from '../hooks/useTitle';
import { formatCompact, formatMoney, formatNumber } from '../lib/format';
import { safeUrl, stripHtml } from '../lib/text';

const RANGES = [
  [1, '24H'],
  [7, '7D'],
  [30, '30D'],
  [90, '90D'],
  [365, '1Y'],
];

function Chart({ coinId, name }) {
  const { currency } = useSettings();
  const [days, setDays] = useState(7);
  const chart = useResource(chartQuery(coinId, currency, days));

  return (
    <section className="card">
      <div className="ranges" role="group" aria-label="Chart range">
        {RANGES.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={days === value} onClick={() => setDays(value)}>
            {label}
          </button>
        ))}
      </div>
      {chart.data ? (
        <PriceChart key={`${currency}:${days}`} prices={chart.data.prices ?? []} currency={currency} label={name} />
      ) : chart.error ? (
        <ErrorState error={chart.error} onRetry={chart.refresh} />
      ) : (
        <Skeleton rows={4} label="Loading chart" />
      )}
    </section>
  );
}

function Description({ html }) {
  const text = stripHtml(html);
  const [open, setOpen] = useState(false);
  if (!text) return <p className="muted">No description is available.</p>;
  const long = text.length > 300;
  return (
    <>
      <p className={long && !open ? 'description clamped' : 'description'}>{text}</p>
      {long && (
        <button type="button" className="link-button" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </>
  );
}

function Coin({ coinId }) {
  const { currency } = useSettings();
  const coin = useResource(coinQuery(coinId), { refreshMs: 90_000 });
  useTitle(coin.data?.name);

  if (!coin.data) {
    return coin.error ? (
      <>
        <ErrorState error={coin.error} onRetry={coin.refresh} />
        <p className="state"><Link to="/">Back to markets</Link></p>
      </>
    ) : (
      <Skeleton label="Loading coin" />
    );
  }

  const { name, symbol, image, links, description, market_data: market = {} } = coin.data;
  const price = market.current_price?.[currency];
  const money = (field) => formatMoney(market[field]?.[currency], currency);
  const compact = (field) => formatCompact(market[field]?.[currency], currency);
  const supply = (value) => formatNumber(value, currency);
  const website = safeUrl(links?.homepage?.[0]);
  const stats = [
    ['24h high', money('high_24h')],
    ['24h low', money('low_24h')],
    ['Market cap', compact('market_cap')],
    ['Volume (24h)', compact('total_volume')],
    ['All-time high', money('ath')],
    ['All-time low', money('atl')],
    ['Circulating supply', supply(market.circulating_supply)],
    ['Total supply', supply(market.total_supply)],
    ['Max supply', supply(market.max_supply)],
  ];

  return (
    <article>
      <p><Link to="/">← Markets</Link></p>
      <div className="coin-head">
        <img src={image?.large} alt="" width="56" height="56" />
        <h1>
          {name} <span className="muted">{symbol?.toUpperCase()}</span>
        </h1>
        <WatchButton id={coinId} name={name} />
        {website && (
          <a href={website} target="_blank" rel="noreferrer noopener">Website ↗</a>
        )}
      </div>
      <p className="price">
        {formatMoney(price, currency)} <Change value={market.price_change_percentage_24h} />
        <span className="muted"> 24h</span>
      </p>
      <StaleNotice error={coin.error} />

      <Chart coinId={coinId} name={name} />

      <dl className="stats">
        {stats.map(([term, value]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <Converter price={price} symbol={symbol?.toUpperCase()} currency={currency} />
      {/* Remount on currency change so the suggested buy price matches it. */}
      <HoldingForm key={currency} coinId={coinId} defaultPrice={price} />

      <section className="card">
        <h2>About {name}</h2>
        <Description html={description?.en} />
      </section>
    </article>
  );
}

export default function CoinPage() {
  const { coinId } = useParams();
  // A new key resets chart range, converter and form when switching coins.
  return <Coin key={coinId} coinId={coinId} />;
}
