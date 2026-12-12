import { vi } from 'vitest';
import { createClient } from '../api/client';

export const coin = (id, over = {}) => ({
  id,
  name: id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' '),
  symbol: id.slice(0, 3),
  image: `https://img.test/${id}.png`,
  current_price: 100,
  market_cap_rank: 1,
  market_cap: 1000,
  total_volume: 500,
  price_change_percentage_1h_in_currency: 0.5,
  price_change_percentage_24h_in_currency: 2,
  price_change_percentage_7d_in_currency: -3,
  sparkline_in_7d: { price: Array.from({ length: 168 }, (_, i) => 100 + (i % 7)) },
  high_24h: 110,
  low_24h: 90,
  ...over,
});

export const COINS = [
  coin('bitcoin', { symbol: 'btc', current_price: 5000, market_cap_rank: 1 }),
  coin('ethereum', { symbol: 'eth', current_price: 300, market_cap_rank: 2 }),
  coin('bitcoin-cash', { symbol: 'bch', current_price: 40, market_cap_rank: 3 }),
];
const HIDDEN = coin('pepe-token', { symbol: 'pepe', current_price: 0.5, market_cap_rank: 900 });

const detail = {
  id: 'bitcoin',
  name: 'Bitcoin',
  symbol: 'btc',
  image: { large: 'https://img.test/b.png' },
  description: { en: 'Bitcoin is <a href="https://x.test">digital money</a>.' },
  links: { homepage: ['https://bitcoin.org'] },
  market_data: {
    current_price: { inr: 5000, usd: 60, eur: 55 },
    market_cap: { inr: 1e12, usd: 12e9, eur: 11e9 },
    total_volume: { inr: 500, usd: 6, eur: 5 },
    high_24h: { inr: 5100, usd: 61, eur: 56 },
    low_24h: { inr: 4900, usd: 59, eur: 54 },
    ath: { inr: 9000, usd: 100, eur: 90 },
    atl: { inr: 1, usd: 0.05, eur: 0.04 },
    circulating_supply: 19000000,
    total_supply: 21000000,
    max_supply: 21000000,
    price_change_percentage_24h: 2.5,
  },
};

function route(url) {
  const { pathname, searchParams } = new URL(url);
  if (pathname === '/coins/markets') {
    const ids = searchParams.get('ids');
    if (ids) return [...COINS, HIDDEN].filter((c) => ids.split(',').includes(c.id));
    return searchParams.get('page') === '1' ? COINS : [];
  }
  if (pathname === '/search') {
    return { coins: searchParams.get('query') === 'pepe' ? [{ id: 'pepe-token' }] : [] };
  }
  if (pathname === '/search/trending') return { coins: [{ item: { id: 'ethereum', name: 'Ethereum', symbol: 'ETH' } }] };
  if (pathname === '/global') {
    return { data: { total_market_cap: { inr: 2e12 }, total_volume: { inr: 1e11 }, market_cap_percentage: { btc: 52.34 } } };
  }
  if (pathname === '/exchange_rates') return { rates: { inr: { value: 100 }, usd: { value: 1 }, eur: { value: 0.9 } } };
  if (pathname === '/coins/bitcoin') return detail;
  if (pathname === '/coins/bitcoin/market_chart') return { prices: [[1000, 10], [2000, 20], [3000, 15]] };
  return null;
}

/** A real client over a fake network, so tests cover caching and error mapping too. */
export function fakeClient({ failWith, failOn } = {}) {
  const state = { failWith, failOn };
  const fetchFn = vi.fn(async (url) => {
    const body = route(url);
    const failing = state.failOn?.test(new URL(url).pathname) ? 429 : state.failWith;
    const status = failing ?? (body === null ? 404 : 200);
    return { ok: status === 200, status, headers: new Headers(), json: async () => body };
  });
  const client = createClient({ baseUrl: 'https://api.test', fetchFn, sleep: async () => {} });
  const requested = () => fetchFn.mock.calls.map(([url]) => new URL(url));
  return { client, fetchFn, state, requested };
}
