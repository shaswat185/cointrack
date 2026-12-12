import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { chartQuery, coinQuery, marketsQuery } from '../api/queries';
import { Change } from '../components/Change';
import { Converter } from '../components/Converter';
import { HoldingForm } from '../components/HoldingForm';
import { PriceChart } from '../components/PriceChart';
import { ErrorState, Skeleton, StaleNotice } from '../components/States';
import { VaadaPanel } from '../components/VaadaPanel';
import { WatchButton } from '../components/WatchButton';
import { useSettings } from '../context/contexts';
import { useResource } from '../hooks/useResource';
import { useSnapshot } from '../hooks/useSnapshot';
import { useTitle } from '../hooks/useTitle';
import { hourlySeries, lastDays } from '../lib/chart';
import { formatCompact, formatMoney, formatNumber } from '../lib/format';
import { safeUrl, stripHtml } from '../lib/text';

const RANGES = [
  [1, '24H'],
  [7, '7D'],
  [30, '30D'],
  [90, '90D'],
  [365, '1Y'],
];

function Chart({ coinId, name, snapshot }) {
  const { currency } = useSettings();
  const [days, setDays] = useState(7);

  // 24H and 7D come from the list's sparkline; longer ranges share one yearly request.
  const sparkline = snapshot?.coin.sparkline_in_7d?.price;
  const local = days <= 7 && sparkline?.length > 24;
  const chart = useResource(local ? null : chartQuery(coinId, currency, days > 7 ? 365 : days));

  let prices;
  if (local) {
    const series = hourlySeries(sparkline, snapshot.updatedAt, snapshot.coin.current_price);
    prices = lastDays(series, days);
  } else if (chart.data) {
    prices = lastDays(chart.data.prices ?? [], days);
  }

  return (
    <section className="card">
      <div className="ranges" role="group" aria-label="Chart range">
        {RANGES.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={days === value} onClick={() => setDays(value)}>
            {label}
          </button>
        ))}
      </div>
      {prices ? (
        <>
          <PriceChart key={`${currency}:${days}`} prices={prices} currency={currency} label={name} />
          {chart.data?.source === 'binance' && currency !== 'usd' && (
            <p className="muted">Binance data, at today’s exchange rate.</p>
          )}
        </>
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
  const coin = useResource(coinQuery(coinId), { refreshMs: 125_000 });
  const snapshot = useSnapshot(coinId, currency);
  // Polling the list keeps the live price moving. Only when the coin was already in a
  // loaded list: a list arriving later would swap the chart under the reader.
  const [listed] = useState(() => Boolean(snapshot));
  useResource(listed ? marketsQuery({ currency }) : null, { refreshMs: 30_000 });
  const detail = coin.data;
  const row = snapshot?.coin;
  useTitle(detail?.name ?? row?.name);

  if (!detail && !row) {
    return coin.error ? (
      <>
        <ErrorState error={coin.error} onRetry={coin.refresh} />
        <p className="state"><Link to="/">Back to markets</Link></p>
      </>
    ) : (
      <Skeleton label="Loading coin" />
    );
  }

  const market = detail?.market_data ?? {};
  // Use whichever source is fresher, and fill gaps from the other.
  const listIsNewer = row && (!detail || snapshot.updatedAt > coin.updatedAt);
  const pick = (fromDetail, fromList) => (listIsNewer ? fromList ?? fromDetail : fromDetail ?? fromList);
  const amount = (field) => pick(market[field]?.[currency], row?.[field]);

  const name = detail?.name ?? row.name;
  const symbol = (detail?.symbol ?? row.symbol)?.toUpperCase();
  const image = detail?.image?.large ?? row?.image;
  const price = row?.live ? row.current_price : amount('current_price');
  const change = pick(market.price_change_percentage_24h, row?.price_change_percentage_24h_in_currency);
  const money = (field) => formatMoney(amount(field), currency);
  const compact = (field) => formatCompact(amount(field), currency);
  const supply = (field) => formatNumber(pick(market[field], row?.[field]), currency);
  const website = safeUrl(detail?.links?.homepage?.[0]);
  const stats = [
    ['24h high', money('high_24h')],
    ['24h low', money('low_24h')],
    ['Market cap', compact('market_cap')],
    ['Volume (24h)', compact('total_volume')],
    ['All-time high', money('ath')],
    ['All-time low', money('atl')],
    ['Circulating supply', supply('circulating_supply')],
    ['Total supply', supply('total_supply')],
    ['Max supply', supply('max_supply')],
  ];

  return (
    <article>
      <p className="back"><Link to="/">← Markets</Link></p>
      <div className="coin-head">
        <img src={image} alt="" width="56" height="56" />
        <h1>
          {name} <span className="muted">{symbol}</span>
        </h1>
        <WatchButton id={coinId} name={name} />
        {website && (
          <a href={website} target="_blank" rel="noreferrer noopener">Website ↗</a>
        )}
      </div>
      <p className="price">
        {formatMoney(price, currency)} <Change value={change} />
        <span className="muted"> 24h</span>
      </p>
      {detail && <StaleNotice error={coin.error} />}

      {/* One column on phones and tablets; tools move beside the chart on wide screens. */}
      <div className="coin-layout">
        <div className="coin-main">
          <Chart coinId={coinId} name={name} snapshot={snapshot} />

          <dl className="stats coin-stats">
            {stats.map(([term, value]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="coin-side">
          <VaadaPanel coinId={coinId} coinName={name} price={price} />
          <Converter price={price} symbol={symbol} currency={currency} />
          {/* Remount on currency change so the suggested buy price matches it. */}
          <HoldingForm key={currency} coinId={coinId} defaultPrice={price} />
        </div>

        <section className="card coin-about">
          <h2>About {name}</h2>
          {detail ? (
            <Description html={detail.description?.en} />
          ) : coin.error ? (
            <p className="muted" role="status">
              The free API is busy. More details will load automatically.{' '}
              <button type="button" className="link-button" onClick={coin.refresh}>Try now</button>
            </p>
          ) : (
            <Skeleton rows={2} label="Loading details" />
          )}
        </section>
      </div>
    </article>
  );
}

export default function CoinPage() {
  const { coinId } = useParams();
  // A new key resets chart range, converter and form when switching coins.
  return <Coin key={coinId} coinId={coinId} />;
}
