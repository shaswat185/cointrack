import { memo } from 'react';
import { Link } from 'react-router-dom';
import { globalQuery, trendingQuery } from '../api/queries';
import { useSettings } from '../context/contexts';
import { useResource } from '../hooks/useResource';
import { formatCompact } from '../lib/format';

/** Secondary content: it stays hidden rather than showing errors if it cannot load. */
export const MarketOverview = memo(function MarketOverview() {
  const { currency } = useSettings();
  const global = useResource(globalQuery()).data?.data;
  const trending = useResource(trendingQuery()).data?.coins;
  const dominance = global?.market_cap_percentage?.btc;

  return (
    <section className="overview" aria-label="Market overview">
      <dl className="stats">
        <div>
          <dt>Total market cap</dt>
          <dd>{formatCompact(global?.total_market_cap?.[currency], currency)}</dd>
        </div>
        <div>
          <dt>24h volume</dt>
          <dd>{formatCompact(global?.total_volume?.[currency], currency)}</dd>
        </div>
        <div>
          <dt>BTC dominance</dt>
          <dd>{dominance == null ? '—' : `${dominance.toFixed(1)}%`}</dd>
        </div>
      </dl>
      <p className="trending">
        <span className="muted">Trending:</span>
        {trending?.slice(0, 7).map(({ item }) => (
          <Link key={item.id} to={`/coin/${item.id}`} className="chip">
            {item.symbol}
          </Link>
        ))}
      </p>
    </section>
  );
});
