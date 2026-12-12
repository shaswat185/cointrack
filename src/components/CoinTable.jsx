import { memo, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../context/contexts';
import { PHONE, useMediaQuery } from '../hooks/useMediaQuery';
import { sortCoins } from '../lib/coins';
import { formatCompact, formatMoney } from '../lib/format';
import { thumbnail } from '../lib/text';
import { Change } from './Change';
import { Sparkline } from './Sparkline';
import { WatchButton } from './WatchButton';

const COLUMNS = [
  { key: 'market_cap_rank', label: '#', className: 'wide' },
  { key: 'name', label: 'Coin', className: 'left' },
  { key: 'current_price', label: 'Price' },
  { key: 'price_change_percentage_1h_in_currency', label: '1h', className: 'wide' },
  { key: 'price_change_percentage_24h_in_currency', label: '24h' },
  { key: 'price_change_percentage_7d_in_currency', label: '7d', className: 'wide' },
  { key: 'market_cap', label: 'Market cap', className: 'wide' },
  { key: 'total_volume', label: 'Volume (24h)', className: 'widest' },
];

const SORT_MENU = [
  ['market_cap_rank:asc', 'Market rank'],
  ['current_price:desc', 'Price: high to low'],
  ['current_price:asc', 'Price: low to high'],
  ['price_change_percentage_24h_in_currency:desc', 'Top gainers (24h)'],
  ['price_change_percentage_24h_in_currency:asc', 'Top losers (24h)'],
  ['total_volume:desc', 'Highest volume'],
  ['name:asc', 'Name A–Z'],
];

const Row = memo(function Row({ coin, currency }) {
  return (
    <tr>
      <td className="star-cell">
        <WatchButton id={coin.id} name={coin.name} />
      </td>
      <td className="wide muted">{coin.market_cap_rank ?? '—'}</td>
      <td className="left">
        <Link to={`/coin/${coin.id}`} className="coin-link">
          <img src={thumbnail(coin.image)} alt="" width="28" height="28" loading="lazy" decoding="async" />
          <span className="coin-text">
            <span className="coin-name">{coin.name}</span>{' '}
            <span className="muted">{coin.symbol?.toUpperCase()}</span>
          </span>
        </Link>
      </td>
      <td className="price-cell">{formatMoney(coin.current_price, currency)}</td>
      <td className="wide"><Change value={coin.price_change_percentage_1h_in_currency} /></td>
      <td className="change-cell"><Change value={coin.price_change_percentage_24h_in_currency} /></td>
      <td className="wide"><Change value={coin.price_change_percentage_7d_in_currency} /></td>
      <td className="wide">{formatCompact(coin.market_cap, currency)}</td>
      <td className="widest">{formatCompact(coin.total_volume, currency)}</td>
      <td className="widest spark-cell"><Sparkline prices={coin.sparkline_in_7d?.price} /></td>
    </tr>
  );
});

export function CoinTable({ coins }) {
  const { currency } = useSettings();
  const [sort, setSort] = useState({ key: 'market_cap_rank', dir: 'asc' });
  const phone = useMediaQuery(PHONE);
  const sorted = useMemo(() => sortCoins(coins, sort), [coins, sort]);

  const sortBy = (key) =>
    setSort((s) => {
      if (s.key === key) return { key, dir: s.dir === 'asc' ? 'desc' : 'asc' };
      // Names and ranks read naturally ascending; money and changes start with the biggest.
      return { key, dir: key === 'name' || key === 'market_cap_rank' ? 'asc' : 'desc' };
    });

  return (
    <div className="table-scroll">
      {phone && (
        <label className="sort-menu">
          Sort by
          <select
            value={`${sort.key}:${sort.dir}`}
            onChange={(e) => {
              const [key, dir] = e.target.value.split(':');
              setSort({ key, dir });
            }}
          >
            {SORT_MENU.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
      )}
      <table className="markets" aria-label="Cryptocurrency markets">
        <thead>
          <tr>
            <th scope="col"><span className="sr-only">Watchlist</span></th>
            {COLUMNS.map(({ key, label, className }) => (
              <th
                key={key}
                scope="col"
                className={className}
                aria-sort={sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
              >
                <button type="button" onClick={() => sortBy(key)}>
                  {label}
                  <span aria-hidden="true">{sort.key === key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}</span>
                </button>
              </th>
            ))}
            <th scope="col" className="widest">Last 7 days</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((coin) => (
            <Row key={coin.id} coin={coin} currency={currency} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
